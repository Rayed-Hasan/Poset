import React from 'react';
import { motion } from 'framer-motion';

export const RotatingStarCube = () => {
  return (
    <div className="perspective h-64 w-64 flex items-center justify-center">
      <motion.div
        className="relative w-48 h-48"
        style={{
          perspective: '1200px',
          transformStyle: 'preserve-3d',
        }}
        animate={{ rotateX: [0, 360], rotateY: [0, 360] }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: 'linear',
        }}
      >
        {/* Cube faces */}
        {[
          { transform: 'rotateY(0deg) translateZ(96px)', label: '1' },
          { transform: 'rotateY(180deg) translateZ(96px)', label: '2' },
          { transform: 'rotateY(90deg) translateZ(96px)', label: '3' },
          { transform: 'rotateY(-90deg) translateZ(96px)', label: '4' },
          { transform: 'rotateX(90deg) translateZ(96px)', label: '5' },
          { transform: 'rotateX(-90deg) translateZ(96px)', label: '6' },
        ].map((face, idx) => (
          <motion.div
            key={idx}
            className="absolute w-48 h-48 flex items-center justify-center border border-emerald-500/40 bg-gradient-to-br from-emerald-600/20 to-cyan-600/10 backdrop-blur-sm"
            style={{
              transform: face.transform,
              transformStyle: 'preserve-3d',
            }}
            animate={{
              borderColor: ['rgba(16, 185, 129, 0.4)', 'rgba(34, 197, 94, 0.6)', 'rgba(16, 185, 129, 0.4)'],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
            }}
          >
            <svg
              width="80"
              height="80"
              viewBox="0 0 52 52"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-emerald-400"
            >
              <path
                d="M26 4L34 18H52L39 28L44 42L26 32L8 42L13 28L0 18H18L26 4Z"
                fill="currentColor"
              />
            </svg>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
};

export default RotatingStarCube;
