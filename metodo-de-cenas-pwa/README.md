# Método de Cenas

PWA de treino diário de fala em inglês: trilha de blocos curtos por cena, exercícios falados com reconhecimento de voz, banco de moldes e correção opcional pelo Gemini.

## Publicar no GitHub Pages

1. Envie todos os arquivos desta pasta para a raiz do repositório (branch `main`).
2. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, pasta `/ (root)`. Salve.
3. Em 1 ou 2 minutos o app fica em `https://<usuario>.github.io/<repositorio>/`.

## Instalar no Android

Abra o endereço no **Chrome** → menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").

## Correção com IA (opcional)

Crie uma chave em https://aistudio.google.com → *Get API key* e cole em **Ajustes** no app. A chave fica salva só no aparelho. O modelo padrão é `gemini-flash-latest`, e dá para trocar em Ajustes.

## Atualizar o app

Depois de mudar arquivos, altere `VERSION` em `sw.js` para que os celulares baixem a versão nova.

## Estrutura

- `index.html`, `css/app.css`: telas
- `js/scenes.js`: cenas das semanas
- `js/frames.js`: moldes, exemplos e erros recorrentes
- `js/speech.js`: voz e reconhecimento de fala do navegador
- `js/ai.js`: chamadas ao Gemini
- `js/app.js`: trilha, lições, exercícios e progresso
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA
