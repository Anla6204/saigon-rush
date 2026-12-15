import {
  resolveVehicleLength,
  type VehicleData,
  type VehicleType,
  type ObstacleType,
  type LightingTheme,
} from '../core';
import { COLOR_PALETTE } from '../render/palette';
import { directions, type Piece } from './layout';

export const names: Record<VehicleType, string> = {
  motorbike: 'Xe máy',
  delivery_bike: 'Giao hàng',
  taxi: 'Taxi',
  pickup_truck: 'Xe tải',
  city_bus: 'Xe buýt',
};
export const obstacles: Record<ObstacleType, string> = {
  banhmi_cart: 'Xe bánh mì',
  barrier: 'Rào chắn',
  divider: 'Dải phân cách',
  planter: 'Bồn cây',
  roadwork: 'Đường đang sửa',
  cones: 'Cọc tiêu',
};
export const themes: Record<LightingTheme, string> = {
  morning: 'Hẻm buổi sáng',
  market: 'Chợ Bến Thành',
  cafe: 'Phố cà phê',
  downtown: 'Bưu điện',
  sunset: 'Phố lồng đèn',
};
const obstacleArt: Record<ObstacleType, string> = {
  barrier:
    '<rect x="12" y="28" width="76" height="40" rx="6" fill="#ffc74a"/><path stroke="#322b26" stroke-width="10" d="M16 65l20-34m0 34 20-34m0 34 20-34"/>',
  divider:
    '<path fill="#b1c2c2" d="M8 29H92V70H8z"/><path fill="#e45637" d="M8 29h20v41H8zm32 0h20v41H40zm32 0h20v41H72z"/>',
  planter:
    '<rect x="13" y="13" width="74" height="74" rx="8" fill="#bf794d"/><circle cx="50" cy="50" r="31" fill="#237152"/><circle cx="43" cy="40" r="22" fill="#98cb56"/>',
  banhmi_cart:
    '<rect x="15" y="25" width="70" height="55" rx="6" fill="#f3a83f"/><path stroke="#fff0ae" stroke-width="5" d="M28 42l10 13m6-13 10 13m6-13 10 13"/><path stroke="#ff6651" stroke-width="14" d="M10 25h80"/><path stroke="white" stroke-dasharray="10" stroke-width="14" d="M10 25h80"/><path stroke="#1a2d37" stroke-width="9" d="M18 84h14m36 0h14"/>',
  roadwork: '<path fill="#ffc442" d="M50 8L95 86H5Z"/><path stroke="#192a32" stroke-width="10" d="M50 35V60m0 7v8"/>',
  cones:
    '<path fill="#ff692c" d="M42 12h16l22 66H20Z"/><path stroke="white" stroke-width="11" d="M32 51h36"/><path stroke="#ff692c" stroke-width="12" d="M9 82H91"/>',
};
function vehicleArt(v: VehicleData) {
  const h = resolveVehicleLength(v) * 100,
    color = COLOR_PALETTE[v.color].cssHex;
  const bike = v.type === 'motorbike' || v.type === 'delivery_bike';
  const body = bike
    ? `
   <rect x="40" y="23" width="20" height="73" rx="8" fill="#122536"/>
   <path d="M19 42H81" stroke="#152833" stroke-width="9" stroke-linecap="round"/>
   <rect x="30" y="26" width="40" height="61" rx="15" fill="${color}" stroke="#102836" stroke-width="3"/>
   <circle cx="50" cy="54" r="17" fill="${color}" stroke="#172c37" stroke-width="4"/>
   <path stroke="white" d="M38 51Q50 41 62 51" stroke-width="4" fill="none"/>
   ${v.type === 'delivery_bike' ? '<rect x="25" y="68" width="50" height="23" rx="4" fill="#da9d59" stroke="#142e3a" stroke-width="4"/>' : '<rect x="43" y="79" width="14" height="6" fill="#fc5548"/>'}`
    : `
   <rect x="10" y="23" width="80" height="${h - 30}" rx="18" fill="${color}" stroke="#152e3c" stroke-width="4"/>
   <path fill="#1b3848" d="M20 49Q50 42 80 49L75 70H25Z"/>
   <path stroke="#fff3be" stroke-width="6" d="M22 34H35M65 34H78"/>
   <rect x="22" y="79" width="56" height="${Math.max(h - 111, 10)}" rx="9" fill="#162d38" opacity=".22"/>
   ${v.type === 'taxi' ? '<rect x="25" y="94" width="50" height="24" rx="5" fill="white"/><text x="50" y="111" text-anchor="middle" fill="#183540" font-size="15" font-weight="800">TAXI</text>' : v.type === 'pickup_truck' ? '<rect x="17" y="86" width="66" height="99" rx="5" fill="#e2e5df"/><path stroke="#acb8bc" stroke-width="4" d="M34 96v77m16-77v77m16-77v77"/>' : '<path stroke="#1a4053" stroke-width="12" stroke-dasharray="30 9" d="M21 82v175M79 82v175"/>'}
   <path stroke="#da423c" stroke-width="6" d="M23 ${h - 18}h12m30 0h12"/>`;
  const angle = directions.indexOf(v.direction) * 90,
    side = angle % 180 !== 0;
  return `<svg aria-hidden="true" viewBox="0 0 ${side ? h : 100} ${side ? 100 : h}"><g transform="translate(${side ? h / 2 : 50} ${side ? 50 : h / 2}) rotate(${angle}) translate(-50 ${-h / 2})">${body}
 <path d="M30 21 50 4 70 21" stroke="#fff" stroke-linejoin="round" stroke-linecap="round" stroke-width="8" fill="none"/>
 ${v.mystery ? '<circle cx="50" cy="62" r="22" fill="#253344"/><text x="50" y="75" font-size="38" text-anchor="middle" fill="#ffdd78">?</text>' : ''}</g></svg>`;
}
export function art(piece: Piece) {
  return 'color' in piece
    ? vehicleArt(piece)
    : `<svg aria-hidden="true" viewBox="0 0 100 100">${obstacleArt[piece.type]}</svg>`;
}
