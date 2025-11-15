/**
 * Tax calculation service
 * Implements tax slabs and calculations based on income
 */

// Tax slabs (example - adjust based on your country's tax rules)
const TAX_SLABS = [
  { min: 0, max: 250000, rate: 0 },
  { min: 250000, max: 500000, rate: 5 },
  { min: 500000, max: 1000000, rate: 20 },
  { min: 1000000, max: Infinity, rate: 30 }
];

/**
 * Calculate income tax based on annual income
 * @param {number} annualIncome - Annual gross income
 * @returns {number} Tax amount
 */
function calculateIncomeTax(annualIncome) {
  let tax = 0;
  let remainingIncome = annualIncome;

  for (let i = TAX_SLABS.length - 1; i >= 0; i--) {
    const slab = TAX_SLABS[i];
    if (annualIncome > slab.min) {
      const taxableAmount = Math.min(remainingIncome, annualIncome - slab.min);
      tax += (taxableAmount * slab.rate) / 100;
      remainingIncome -= taxableAmount;
    }
  }

  return Math.round(tax);
}

/**
 * Calculate monthly tax from annual tax
 * @param {number} annualTax - Annual tax amount
 * @returns {number} Monthly tax
 */
function calculateMonthlyTax(annualTax) {
  return Math.round(annualTax / 12);
}

/**
 * Calculate PF (Provident Fund) deduction
 * @param {number} basicSalary - Basic salary
 * @param {number} pfPercentage - PF percentage (default 12%)
 * @returns {number} PF deduction amount
 */
function calculatePF(basicSalary, pfPercentage = 12) {
  // PF is typically calculated on basic salary, capped at a maximum
  const maxPFBase = 15000; // Example cap
  const pfBase = Math.min(basicSalary, maxPFBase);
  return Math.round((pfBase * pfPercentage) / 100);
}

/**
 * Calculate professional tax (if applicable)
 * @param {number} monthlySalary - Monthly salary
 * @returns {number} Professional tax
 */
function calculateProfessionalTax(monthlySalary) {
  // Example professional tax slabs
  if (monthlySalary <= 10000) return 0;
  if (monthlySalary <= 15000) return 150;
  if (monthlySalary <= 25000) return 200;
  return 250;
}

module.exports = {
  calculateIncomeTax,
  calculateMonthlyTax,
  calculatePF,
  calculateProfessionalTax
};

