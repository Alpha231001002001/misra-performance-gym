export const toKg = (weight, unit) => unit === 'lb' ? weight / 2.2046226218 : weight;
export const fromKg = (weight, unit) => unit === 'lb' ? weight * 2.2046226218 : weight;
