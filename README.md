# Luxclin — Frontend

Interface web do **Luxclin**, um sistema de gestão operacional para clínicas de estética de pequeno e médio porte. O frontend oferece a experiência de uso dos módulos de agendamento, financeiro e prontuário digital, consumindo a API do backend.

> Projeto de portfólio — Universidade Católica de Santa Catarina (2026).

---

## Funcionalidades

- **Agenda visual:** marcação de atendimentos com checagem de profissional, sala e equipamento.
- **Painel financeiro:** visualização de comissões, repasses e fechamento por período.
- **Prontuário digital:** linha do tempo do cliente com fotos de antes/depois e anotações por sessão.
- **Design System próprio:** componentes reutilizáveis para consistência visual e responsividade.

---

## Stack

- **Framework:** Next.js (React)
- **Linguagem:** TypeScript
- **Estilização:** Tailwind CSS
- **Gerenciador de pacotes:** npm / yarn / pnpm

---

## Como rodar localmente

### Pré-requisitos
- Node.js (versão LTS recomendada)
- npm, yarn ou pnpm
- Backend do Luxclin em execução (para consumir a API)

### Passos

```bash
# 1. Clonar o repositório
git clone https://github.com/<usuario>/<repo-frontend>.git
cd <repo-frontend>

# 2. Instalar dependências
npm install

# 3. Configurar variáveis de ambiente
cp .env.example .env.local

# 4. Rodar o servidor de desenvolvimento
npm run dev
```

A aplicação ficará disponível em `http://localhost:3000`.

---

## Variáveis de ambiente

Crie um arquivo `.env.local` na raiz com, por exemplo:

```env
# URL base da API do backend
NEXT_PUBLIC_API_URL=http://localhost/api
```

> Variáveis expostas ao navegador devem ter o prefixo `NEXT_PUBLIC_`.

---

## Scripts disponíveis

```bash
npm run dev      # Ambiente de desenvolvimento
npm run build    # Build de produção
npm run start    # Servir o build de produção
npm run lint     # Análise estática (ESLint)
```

---

## Estrutura do repositório

```
.
├── src/
│   ├── app/         # Rotas e páginas (App Router)
│   ├── components/  # Componentes reutilizáveis (Design System)
│   ├── lib/         # Helpers, clientes de API, hooks
│   └── styles/      # Estilos globais / Tailwind
├── public/          # Assets estáticos
├── .env.example
└── package.json
```

> Ajuste a estrutura acima conforme a organização real do repositório.

---

## Integração com o backend

O frontend consome a API do backend do Luxclin (Laravel). Garanta que:

1. O backend esteja rodando e acessível.
2. A variável `NEXT_PUBLIC_API_URL` aponte para o endereço correto da API.
3. As credenciais/tokens de autenticação estejam configurados conforme o fluxo de login.

---

## Contribuição

1. Crie uma branch a partir da `main` (`git checkout -b feature/minha-feature`).
2. Faça commits claros e objetivos.
3. Rode `npm run lint` e `npm run build` antes de abrir o Pull Request.

---

## Licença

Uso acadêmico

---

## Autor

**Gabriel Henrique Karing** — gabriel.karing@catolicasc.edu.br
Portfólio Católica SC — 2026
