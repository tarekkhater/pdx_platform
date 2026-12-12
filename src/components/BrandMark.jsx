import React from 'react';
import { BRAND } from '@/config/brand';

/** The broker mark for this build. */
const BrandMark = ({ className = 'w-7 h-7', alt = BRAND.name }) => (
  <img src={BRAND.mark} alt={alt} className={`flex-shrink-0 object-contain ${className}`} />
);

export default BrandMark;
