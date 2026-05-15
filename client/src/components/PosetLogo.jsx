import React from 'react';

export const poset_MARK_PATH = 'M60 8L69.9 50.1L112 60L69.9 69.9L60 112L50.1 69.9L8 60L50.1 50.1Z';

export const posetLogoIcon = ({ size = 24, animated = false, className = '' }) => {
  const animationClass = animated ? 'animate-[pulse_2.8s_ease-in-out_infinite]' : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${animationClass} ${className}`.trim()}
      aria-hidden="true"
    >
      <path
        d={poset_MARK_PATH}
        fill="currentColor"
      />
    </svg>
  );
};

export const posetLogo = ({ showText = true, animated = false, className = '', textClassName = '' }) => {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`.trim()}>
      <div className="relative">
        <posetLogoIcon size={24} animated={animated} />
      </div>
      {showText && (
        <span
          className={`text-[17px] font-semibold tracking-[-0.03em] leading-none lowercase ${textClassName}`.trim()}
        >
          poset
        </span>
      )}
    </div>
  );
};

export default posetLogo;
