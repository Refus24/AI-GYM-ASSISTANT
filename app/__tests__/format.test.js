import { digits, fmtInt, hm, kgText, pad, roundKg } from '../src/utils/format';

describe('format helpers', () => {
  test('thousands separators', () => {
    expect(fmtInt(1234567)).toBe('1,234,567');
    expect(fmtInt(999.6)).toBe('1,000');
  });
  test('timer text is m:ss under an hour, h:mm:ss above', () => {
    expect(hm(65)).toBe('1:05');
    expect(hm(3725)).toBe('1:02:05');
  });
  test('pad, digits, kg text', () => {
    expect(pad(7)).toBe('07');
    expect(digits('7a5 kg')).toBe('75');
    expect(kgText(62.5)).toBe('62.5');
    expect(kgText(60)).toBe('60');
  });
  test('roundKg rounds to the nearest 0.5 kg', () => {
    expect(roundKg(61.3)).toBe(61.5);
    expect(roundKg(61.2)).toBe(61);
  });
});
