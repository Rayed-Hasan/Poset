#!/usr/bin/env node

// =============================================================================
// Credential Key Rotation Script
// scripts/rotate-credentials.js
//
// Migrates encrypted credentials from old key to new key.
// Run this when CREDENTIAL_ENCRYPTION_KEY needs to be rotated.
// =============================================================================

import dotenv from 'dotenv';
import { supabaseAdmin } from '../server/supabaseClient.js';

// Load environment variables
dotenv.config();

const OLD_KEY = process.env.OLD_CREDENTIAL_ENCRYPTION_KEY;
const NEW_KEY = process.env.NEW_CREDENTIAL_ENCRYPTION_KEY;

if (!OLD_KEY || !NEW_KEY) {
  console.error('❌ Missing required environment variables:');
  console.error('   OLD_CREDENTIAL_ENCRYPTION_KEY - Current/old encryption key');
  console.error('   NEW_CREDENTIAL_ENCRYPTION_KEY - New encryption key to migrate to');
  process.exit(1);
}

if (OLD_KEY === NEW_KEY) {
  console.error('❌ Old and new keys are identical. Nothing to migrate.');
  process.exit(1);
}

console.log('🔄 Starting credential key rotation...');

// Import crypto functions
import crypto from 'crypto';

const ENCRYPTION_PREFIX_V1 = "enc:v1:";
const ENCRYPTION_PREFIX_V2 = "enc:v2:";

function isEncryptedCredential(value) {
  return typeof value === "string" && (value.startsWith(ENCRYPTION_PREFIX_V1) || value.startsWith(ENCRYPTION_PREFIX_V2));
}

function deriveAes256Key(source) {
  if (/^[0-9a-fA-F]{64}$/.test(source)) {
    return Buffer.from(source, "hex");
  }
  return crypto.createHash("sha256").update(source, "utf8").digest();
}

function decryptWithKey(value, key) {
  if (!value || value === '') return value;
  
  if (!isEncryptedCredential(value)) {
    return value; // Legacy plaintext
  }
  
  const prefix = value.startsWith(ENCRYPTION_PREFIX_V1) ? ENCRYPTION_PREFIX_V1 : ENCRYPTION_PREFIX_V2;
  const payload = value.slice(prefix.length);
  const [ivB64, cipherB64, authTagB64] = payload.split(":");
  
  if (!ivB64 || !cipherB64 || !authTagB64) {
    throw new Error("Invalid encrypted credential format.");
  }
  
  const derivedKey = deriveAes256Key(key);
  const iv = Buffer.from(ivB64, "base64");
  const encrypted = Buffer.from(cipherB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  
  const decipher = crypto.createDecipheriv("aes-256-gcm", derivedKey, iv);
  decipher.setAuthTag(authTag);
  
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

function encryptWithKey(plainText, key) {
  if (plainText == null || plainText === "") {
    return plainText;
  }
  
  const derivedKey = deriveAes256Key(key);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", derivedKey, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(String(plainText), "utf8"),
    cipher.final(),
  ]);
  
  const authTag = cipher.getAuthTag();
  
  return `${ENCRYPTION_PREFIX_V2}${iv.toString("base64")}:${encrypted.toString("base64")}:${authTag.toString("base64")}`;
}

// Tables that might contain encrypted credentials
const TABLES_TO_MIGRATE = [
  {
    name: 'integrations',
    columns: ['meta_access_token', 'api_key', 'webhook_secret', 'access_token'],
    primaryKey: 'id'
  },
  {
    name: 'user_mfa_factors',
    columns: ['secret_encrypted'],
    primaryKey: 'id'
  }
];

let totalMigrated = 0;
let totalErrors = 0;

async function migrateTable(tableInfo) {
  console.log(`\n📋 Migrating table: ${tableInfo.name}`);
  
  try {
    // Fetch all rows from the table
    const { data: rows, error } = await supabaseAdmin
      .from(tableInfo.name)
      .select(`*, ${tableInfo.columns.join(', ')}`);
    
    if (error) {
      console.error(`❌ Failed to fetch ${tableInfo.name}:`, error.message);
      totalErrors++;
      return;
    }
    
    if (!rows || rows.length === 0) {
      console.log(`✅ No rows found in ${tableInfo.name}`);
      return;
    }
    
    console.log(`📊 Found ${rows.length} rows to check`);
    
    const updates = [];
    
    for (const row of rows) {
      let needsUpdate = false;
      const updatedData = { ...row };
      
      // Check each column for encrypted credentials
      for (const column of tableInfo.columns) {
        const value = row[column];
        
        if (value && isEncryptedCredential(value)) {
          try {
            // Decrypt with old key
            const decrypted = decryptWithKey(value, OLD_KEY);
            
            // Re-encrypt with new key
            const reencrypted = encryptWithKey(decrypted, NEW_KEY);
            
            updatedData[column] = reencrypted;
            needsUpdate = true;
            
            console.log(`  🔑 Updated ${tableInfo.name}.${row[tableInfo.primaryKey]}.${column}`);
          } catch (err) {
            console.error(`  ❌ Failed to migrate ${tableInfo.name}.${row[tableInfo.primaryKey]}.${column}:`, err.message);
            totalErrors++;
          }
        }
      }
      
      if (needsUpdate) {
        updates.push(updatedData);
      }
    }
    
    // Update rows in batches
    if (updates.length > 0) {
      console.log(`💾 Updating ${updates.length} rows...`);
      
      for (const update of updates) {
        const { error: updateError } = await supabaseAdmin
          .from(tableInfo.name)
          .update(update)
          .eq(tableInfo.primaryKey, update[tableInfo.primaryKey]);
        
        if (updateError) {
          console.error(`  ❌ Failed to update ${tableInfo.name}.${update[tableInfo.primaryKey]}:`, updateError.message);
          totalErrors++;
        } else {
          totalMigrated++;
        }
      }
    } else {
      console.log(`✅ No encrypted credentials found in ${tableInfo.name}`);
    }
    
  } catch (err) {
    console.error(`❌ Error migrating table ${tableInfo.name}:`, err.message);
    totalErrors++;
  }
}

// Main execution
async function main() {
  console.log(`🔑 Old key: ${OLD_KEY.substring(0, 8)}...`);
  console.log(`🔑 New key: ${NEW_KEY.substring(0, 8)}...`);
  
  for (const table of TABLES_TO_MIGRATE) {
    await migrateTable(table);
  }
  
  console.log('\n📊 Migration Summary:');
  console.log(`✅ Successfully migrated: ${totalMigrated} credentials`);
  console.log(`❌ Errors: ${totalErrors}`);
  
  if (totalErrors > 0) {
    console.log('\n⚠️  Migration completed with errors. Please review logs above.');
    process.exit(1);
  } else {
    console.log('\n🎉 Migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('1. Update your .env file to use the new CREDENTIAL_ENCRYPTION_KEY');
    console.log('2. Remove OLD_CREDENTIAL_ENCRYPTION_KEY from your environment');
    console.log('3. Test that your application can decrypt credentials normally');
    console.log('4. Commit the updated .env file (if versioned)');
  }
}

// Handle uncaught errors
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

main().catch(err => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
