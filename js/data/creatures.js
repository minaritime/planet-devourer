import { NATURE } from './creatures/nature.js';
import { SEWER } from './creatures/sewer.js';
import { ALLEY } from './creatures/alley.js';
import { ROAD } from './creatures/road.js';
import { CITY } from './creatures/city.js';
import { WAR_UNITS } from './creatures/war.js';

/** 모든 먹이와 위협. 지역별 파일에 나눠 적는다 */
export const CREATURES = { ...NATURE, ...SEWER, ...ALLEY, ...ROAD, ...CITY, ...WAR_UNITS };
