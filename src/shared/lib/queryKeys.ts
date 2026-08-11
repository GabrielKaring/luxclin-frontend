/**
 * Chaves de query usadas por mais de uma feature.
 *
 * Ficam no shared porque quem invalida nem sempre é quem consulta: alterar a
 * janela de funcionamento da clínica precisa derrubar o cache da agenda e dos
 * horários disponíveis, que são carregados por outra feature. Chave duplicada
 * em literal quebra em silêncio quando uma das pontas é renomeada.
 */
export const AGENDA_KEY = "appointments";

export const AVAILABILITY_KEY = "availability";

export const COMMISSIONS_KEY = "commissions";
