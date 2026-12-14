import type { IndustryId } from '../core/types';
import { sports } from './sports';
import { beauty } from './beauty';
import { restaurants } from './restaurants';
import { digital } from './digital';
import type { IndustryConfig } from './types';

export const INDUSTRIES: Record<IndustryId, IndustryConfig> = {
  sports,
  'beauty-health': beauty,
  restaurants,
  'digital-business': digital,
};

export const INDUSTRY_LIST: IndustryConfig[] = [sports, beauty, restaurants, digital];
export type { IndustryConfig } from './types';
