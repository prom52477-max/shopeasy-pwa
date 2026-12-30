import { motion } from 'framer-motion';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Brand-new 21st.dev-inspired pure white & obsidian geometric cube/ledger logo mark.
 */
export function BrandLogo({ size = 44, className = '' }: BrandLogoProps) {
  return (
    <motion.div
      whileHover={{ rotate: 6, scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl border border-line bg-white shadow-xs ${className}`}
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M7 11.5L18 5L29 11.5V24.5L18 31L7 24.5V11.5Z"
          stroke="#09090B"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M7 11.5L18 18L29 11.5"
          stroke="#09090B"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M18 18V31"
          stroke="#09090B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="2.2" fill="#09090B" />
      </svg>
    </motion.div>
  );
}
