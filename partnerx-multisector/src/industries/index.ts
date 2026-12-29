import type { IndustryId } from '../core/types';
import { sports } from './sports';
import { beauty } from './beauty';
import { restaurants } from './restaurants';
import { digital } from './digital';
import { construction } from './construction';
import type { IndustryConfig } from './types';

export const INDUSTRIES: Record<IndustryId, IndustryConfig> = {
  sports,
  'beauty-health': beauty,
  restaurants,
  'digital-business': digital,
  construction,
};

export const INDUSTRY_LIST: IndustryConfig[] = [sports, beauty, restaurants, digital, construction];
export type { IndustryConfig } from './types';
