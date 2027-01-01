// Real calendar days, as local 'YYYY-MM-DD' keys that sort in date order.
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysBefore = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - n));
};
export const prevDay = (key) => daysBefore(key, 1);
