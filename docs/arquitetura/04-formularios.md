# 4. Formulários: React Hook Form + Zod

## O problema

Formulário é onde três preocupações se encontram: estado dos campos, validação e submissão.
Feito à mão (`useState` por campo + `if`s de validação), cada formulário reinventa as três — com
re-renders a cada tecla e regras de validação espalhadas pelo JSX.

## A decisão: RHF para o estado, Zod para o contrato

- **React Hook Form** gerencia o estado dos campos por referência (inputs não controlados) —
  digitar não re-renderiza o formulário inteiro.
- **Zod** declara o formato válido dos dados **uma vez**, fora do componente, e o
  `zodResolver` (`@hookform/resolvers/zod`) conecta os dois.

```ts
const form = useForm<NovoPaciente>({
  resolver: zodResolver(novoPacienteSchema),
});
```

## Schemas por feature — `features/<feature>/schemas/index.ts`

Exemplo real (`src/features/patients/schemas/index.ts`):

```ts
const cpfRegex = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;

export const novoPacienteSchema = z.object({
  name:  z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  cpf:   z.string().regex(cpfRegex, "CPF inválido (use 000.000.000-00)").optional().or(z.literal("")),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  // ...
});

export type NovoPaciente = z.infer<typeof novoPacienteSchema>;
```

As decisões embutidas:

- **Mensagens de erro em pt-BR dentro do schema** — a validação e o texto exibido ao usuário
  vivem juntos; o componente não inventa mensagens.
- **Tipo inferido exportado ao lado do schema** (`z.infer`). O schema é a fonte da verdade e o
  tipo TypeScript deriva dele — impossível os dois divergirem. O tipo alimenta o
  `useForm<NovoPaciente>()` e a mutation que envia os dados.
- **`.optional().or(z.literal(""))`** — inputs HTML vazios produzem `""`, não `undefined`; o
  schema aceita as duas formas de "não preenchido" para campos opcionais.
- Formatos brasileiros (CPF, telefone) validados por regex **com a máscara esperada na mensagem**.

## Divisão de trabalho com o backend

O Zod valida o que o navegador consegue saber (formato, obrigatoriedade, tamanho). Regras de
negócio (CPF duplicado, conflito de horário) são do backend — o formulário trata a resposta de
erro da API (422/409 no formato `{error, code, message}`) e exibe a mensagem, sem duplicar a
regra no cliente. Validação de frontend é usabilidade; a validação que protege o sistema é a do
servidor.

## Composição com o Design System

Formulários de cadastro/edição usam o `LuxDrawer` (documento 6) como contêiner — ex.:
`NovoPacienteDrawer` (`src/features/patients/components/`) e `NovoAgendamentoDrawer`
(`src/features/appointments/components/`). Submissão bloqueia duplo envio (botão desabilitado +
spinner durante a mutation) e conclui com toast (`sonner`) + invalidação da query da listagem
(documento 3).
