const loanMethods = [
  ['Hạn mức tín dụng', 'HMTD'],
  ['Cho vay từng lần', 'Từng lần'],
] as const;

function methodLabels(value: string) {
  const key = value.trim().toLowerCase();
  return loanMethods.find(pair => pair.some(label => label.toLowerCase() === key));
}

export function fullLoanMethod(value: string) {
  return methodLabels(value)?.[0] ?? value;
}

export function shortLoanMethod(value: string) {
  return methodLabels(value)?.[1] ?? value;
}
