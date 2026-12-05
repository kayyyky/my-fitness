# My Fitness

Diário pessoal de treino, alimentação e peso. Os registros ficam no IndexedDB do navegador. O aplicativo roda sem cadastro e funciona offline depois que o cache inicial estiver pronto.

## Desenvolvimento

Use Node.js 26 e execute na pasta `my-fitness`.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run preview
```

No PowerShell, use `npm.cmd` se a política local bloquear `npm.ps1`. O servidor de desenvolvimento abre na raiz. Para conferir o service worker, use a URL com `/my-fitness/` informada pelo preview de produção.

## Instalação no iPhone

1. Abra a URL HTTPS publicada no Safari.
2. Use **Compartilhar → Adicionar à Tela de Início** e ative **Abrir como App da Web** se a opção aparecer.
3. Abra o app pelo ícone com internet e espere a confirmação de que está pronto para uso offline.
4. Crie um registro de teste, ative o modo avião e reabra pelo ícone. Confira a leitura e tente salvar outro registro.

## Dados e backups

- Calorias e macros são preenchidos manualmente para a porção registrada.
- O banco é local a cada origem e instalação. Mudar de endereço, limpar dados do navegador ou perder o aparelho pode tornar os registros inacessíveis.
- Em **Ajustes**, exporte o JSON e guarde-o em um local privado. Ao restaurar, o app valida o arquivo e substitui todos os registros em uma operação.

## GitHub Pages

Configure **Settings → Pages → GitHub Actions** no repositório público `my-fitness`. O workflow da branch `main` executa lint, testes e build com o lockfile e publica apenas `my-fitness/dist`.
