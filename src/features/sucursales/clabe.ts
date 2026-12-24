const PESOS = [3, 7, 1] as const;

/**
 * CLABE interbancaria: 18 dígitos, el último es verificador. Validarlo atrapa
 * un dígito mal capturado antes de mandarle a un cliente una cuenta equivocada.
 */
export function esClabeValida(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  const suma = [...clabe.slice(0, 17)].reduce((acc, d, i) => acc + ((Number(d) * PESOS[i % 3]) % 10), 0);
  return (10 - (suma % 10)) % 10 === Number(clabe[17]);
}
