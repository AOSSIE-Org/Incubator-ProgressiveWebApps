/**
 * Official ATO 11-digit Australian Business Number (ABN) validation & formatting.
 *
 * Algorithm:
 * 1. Strip whitespace and validate exactly 11 ASCII digits (leading digit >= 1).
 * 2. Subtract 1 from the first digit.
 * 3. Multiply each digit by [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19].
 * 4. Sum the weighted products; valid ABNs have sum % 89 === 0.
 */

const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19] as const;

export function normalizeAbn(input: string): string {
	return input.replace(/\D+/g, '');
}

export function isValidAbn(input: string): boolean {
	const digits = normalizeAbn(input);
	if (!/^\d{11}$/.test(digits)) {
		return false;
	}
	const nums = digits.split('').map((ch) => Number(ch));
	if (nums[0] === 0) {
		return false;
	}
	nums[0] -= 1;
	const weightedSum = nums.reduce((acc, digit, idx) => acc + digit * ABN_WEIGHTS[idx], 0);
	return weightedSum % 89 === 0;
}

export function formatAbn(input: string): string {
	const digits = normalizeAbn(input);
	if (digits.length !== 11) {
		return input.trim();
	}
	return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 11)}`;
}
