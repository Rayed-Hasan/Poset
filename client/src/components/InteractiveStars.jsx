import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

export const InteractiveStars = () => {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);
  const [stars, setStars] = useState([]);

  // Generate random stars on mount
  useEffect(() => {
    const generatedStars = Array.from({ length: 60 }).map(() => ({
      id: Math.random(),
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 1.5 + 0.5,
      duration: Math.random() * 20 + 20,
    }));
    setStars(generatedStars);
  }, []);

  // Handle mouse movement
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setMousePos({
          x: (e.clientX - rect.left) / rect.width,
          y: (e.clientY - rect.top) / rect.height,
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden pointer-events-none">
      {stars.map((star) => {
        // Calculate distance from mouse
        const distX = star.x - mousePos.x * 100;
        const distY = star.y - mousePos.y * 100;
        const distance = Math.sqrt(distX * distX + distY * distY);
        const moveStrength = Math.max(0, 1 - distance / 30);

        return (
          <motion.div
            key={star.id}
            className="absolute rounded-full bg-emerald-400/40"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
            }}
            animate={{
              x: distX * moveStrength * 15,
              y: distY * moveStrength * 15,
              opacity: [0.1, 0.3, 0.1],
            }}
            transition={{
              x: { type: 'spring', stiffness: 50, damping: 10 },
              y: { type: 'spring', stiffness: 50, damping: 10 },
              opacity: {
                duration: star.duration,
                repeat: Infinity,
                ease: 'easeInOut',
              },
            }}
          />
        );
      })}
    </div>
  );
};

export default InteractiveStars;
