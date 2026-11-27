/** A number with a fixed number of decimals and a proper minus sign. */
export const num = (x: number, digits: number) => x.toFixed(digits).replace('-', '−');
