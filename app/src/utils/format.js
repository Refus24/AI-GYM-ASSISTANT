export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// pure helpers
export const fmtInt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const pad = (n) => (n < 10 ? '0' + n : String(n));

// live clock: 4:05 under an hour, 1:02:09 after (the old h/m format looked frozen for the first minute)
export const hm = (s) =>
  s < 3600
    ? `${Math.floor(s / 60)}:${pad(s % 60)}`
    : `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;

export const digits = (v) => v.replace(/[^0-9]/g, '');

export const roundKg = (x) => Math.round(x * 2) / 2;

export const kgText = (k) => String(Math.round(k * 10) / 10);
