# Guia Floripa

Guia pessoal de praias e trilhas de Florianópolis. Site estático, sem etapa de build.

- `dados.js`: fichas e fontes
- `geo.js`: contornos das praias e traçados das trilhas, © colaboradores do OpenStreetMap (ODbL)
- `fotos.js`: fotos do Wikimedia Commons, com autor e licença
- `clima.js`: previsão do Open-Meteo, classificação e melhor horário
- `app.js`: tela, notas, roteiro do dia, comparação e modo trilha
- `nuvem.js` e `config.js`: login Google e Firestore
- `firestore.rules`: regras que devem estar publicadas no Firebase

As notas pessoais ficam no Firestore, protegidas por login. Nada pessoal fica neste repositório.

Ao publicar uma versão nova, mude o número de `V` em `sw.js`.
