# Artefatos do TCC

Materiais complementares do Trabalho de Conclusão de Curso “Da persona ao requisito: uma plataforma web para Engenharia de Requisitos orientada a personas apoiada por IA” (Lucas Eduardo Souza de Moura, Engenharia de Software, IComp/UFAM, 2026).

## Histórias de usuário

[`historias-de-usuario.md`](historias-de-usuario.md) traz as 18 histórias de usuário da plataforma, com os 114 critérios de aceitação completos (seção 2.5 do TCC).

## Personas geradas pela plataforma

A pasta [`personas/`](personas/) contém as personas e os requisitos usados na elicitação dos requisitos da própria plataforma (seção 2.4 do TCC).

Foram cadastrados três projetos com o mesmo contexto ([`entrada-projeto.json`](personas/entrada-projeto.json)), que diferem apenas no nível de experiência com tecnologia. O nome e a idade das personas foram sugeridos pelo modelo. Cada persona gerou dez requisitos funcionais e seis não funcionais.

| Nível de experiência | Persona | Relatório | Dados |
|---|---|---|---|
| Baixo | Beatriz Rocha, 21 anos | [PDF](personas/persona-baixa-beatriz.pdf) | [JSON](personas/persona-baixa-beatriz.json) |
| Moderado | Lucas Andrade, 28 anos | [PDF](personas/persona-moderada-lucas.pdf) | [JSON](personas/persona-moderada-lucas.json) |
| Alto | Rodrigo Mendonça, 32 anos | [PDF](personas/persona-alta-rodrigo.pdf) | [JSON](personas/persona-alta-rodrigo.json) |

Os arquivos foram exportados pela própria plataforma e estão como o modelo os gerou, sem correções. Os requisitos da persona de nível moderado, por exemplo, vieram sem acentuação.

## Diagramas e banco de dados

A pasta [`diagramas/`](diagramas/) contém as figuras do TCC em SVG e PNG:

- [`fig-fluxo`](diagramas/fig-fluxo.svg): fluxo de uso da plataforma;
- [`fig-c4-contexto`](diagramas/fig-c4-contexto.svg): diagrama de contexto (C4, nível 1);
- [`fig-c4-conteineres`](diagramas/fig-c4-conteineres.svg): diagrama de contêineres (C4, nível 2);
- [`fig-modelo-dados`](diagramas/fig-modelo-dados.svg): modelo de dados.

[`smartpathy-schema.sql`](diagramas/smartpathy-schema.sql) cria as tabelas do banco no MySQL. Ele foi gerado a partir de `backend/prisma/schema.prisma` com:

```bash
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script
```
