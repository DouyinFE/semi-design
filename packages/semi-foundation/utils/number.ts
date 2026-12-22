/**
 * Solve the problem of js addition accuracy
 * e.g.
 *  0.1 + 0.2 => 0.30000000000000004
 *  plus(0.1, 0.2) => 0.3
 * @param {Number} num1
 * @param {Number} num2
 */
export function plus(num1: number, num2: number) {
    const digits = Math.max(...[num1, num2].map(num => {
        const [coefficient, exponent = '0'] = num.toString().split('e');
        return Math.max(0, (coefficient.split('.')[1] || '').length - Number(exponent));
    }));
    const baseNum = Math.pow(10, digits);
    const scaled1 = num1 * baseNum;
    const scaled2 = num2 * baseNum;
    const scaledSum = scaled1 + scaled2;
    if (
        !Number.isFinite(scaledSum) ||
        Math.abs(scaled1) > Number.MAX_SAFE_INTEGER ||
        Math.abs(scaled2) > Number.MAX_SAFE_INTEGER ||
        Math.abs(scaledSum) > Number.MAX_SAFE_INTEGER
    ) {
        return num1 + num2;
    }
    // Shift back in decimal form to avoid introducing division rounding errors.
    const [coefficient, exponent = '0'] = Math.round(scaledSum).toString().split('e');
    return Number(`${coefficient}e${Number(exponent) - digits}`);
}

export function minus(num1: number, num2: number) {
    return plus(num1, -num2);
}
