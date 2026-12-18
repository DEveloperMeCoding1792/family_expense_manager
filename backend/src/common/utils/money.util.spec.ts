import { fromPaise, splitEqually, subtractMoney, sumMoney, toPaise } from './money.util.js';

describe('money.util', () => {
  it('converts INR strings and numbers to exact integer paise', () => {
    expect(toPaise('2000.00')).toBe(200000);
    expect(toPaise('500.5')).toBe(50050);
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise('0.10')).toBe(10);
  });

  it('avoids IEEE-754 floating-point drift (0.1 + 0.2 = 0.30)', () => {
    expect(sumMoney(['0.10', '0.20'])).toBe('0.30');
    expect(sumMoney([0.1, 0.2])).toBe('0.30');
    expect(sumMoney(['2000.00', '500.00', '1000.00'])).toBe('3500.00');
  });

  it('subtracts exact amounts without float error', () => {
    expect(subtractMoney('10000.00', '3500.75')).toBe('6499.25');
  });

  it('splits amounts equally while reconciling remainder paise exactly', () => {
    const shares = splitEqually('100.00', 3);
    expect(shares).toEqual(['33.34', '33.33', '33.33']);
    expect(sumMoney(shares)).toBe('100.00');
  });

  it('rejects malformed amounts or invalid split counts', () => {
    expect(() => toPaise('12.345')).toThrow();
    expect(() => toPaise('abc')).toThrow();
    expect(() => splitEqually('100.00', 0)).toThrow();
    expect(() => fromPaise(12.5)).toThrow();
  });
});
