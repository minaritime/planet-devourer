/** 나라 지역의 새 군대(그림 draw/warArt.js). 움직임과 수치는 data/war.js 에 있고, 여기는 그림 크기만 적는다 */
export const WAR_UNITS = {
  destroyer: { name: '구축함', hue: 210, move: 'war', ext: 2.6 },
  flagship: { name: '연합 기함', hue: 220, move: 'war', ext: 2.8 },
  battery: { name: '해안포', hue: 35, move: 'war', sit: 0.8, ext: 1.7 },
  launcher: { name: '미사일 발사대', hue: 95, move: 'war', sit: 0.75, ext: 2.7 },
};
