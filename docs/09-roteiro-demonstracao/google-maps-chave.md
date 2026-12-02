# Roteiro: chave do Google Maps para o APK do AXIS

O mapa do app usa `react-native-maps` com Google Maps (decisão da issue #29). **No Expo Go não precisa de chave**; no **APK** do Android precisa. Este roteiro leva uns 30 a 40 minutos, mais o tempo dos dois builds do EAS.

Pacote do app (já definido em `apps/mobile/app.json`): **`com.jvfsccp.axis`**.

> **Um build só.** A chave é restrita ao pacote **e ao SHA-1 do keystore** que assina o APK, mas essa restrição vale no Google Cloud e pode ser adicionada depois, sem rebuild. O keystore pode ser criado antes de qualquer build com `npx eas-cli credentials -p android`. Ordem: keystore → SHA-1 → chave restrita → variável no EAS → build (já com a chave). Se o keystore já existir, pule o passo 4.

## 0. Antes de começar

- Uma conta Google (use o e-mail do grupo, não um pessoal).
- Um cartão para o billing. O Google exige billing mesmo para o uso gratuito do Maps SDK no mobile; há crédito de teste de US$ 300 por 90 dias para conta nova elegível.
- A conta Expo do grupo (`npx eas-cli login` já feito, ver README do app).
- Um gerenciador de senhas do grupo para guardar a chave.

## 1. Criar o projeto no Google Cloud

1. Abra <https://console.cloud.google.com/> com a conta do grupo.
2. No topo, clique no seletor de projeto → **Novo projeto**.
3. Nome: `axis-maps` → **Criar**. Espere o aviso de criado e **selecione o projeto** no seletor.

## 2. Vincular o faturamento (billing) e travar o custo

1. Menu ☰ → **Faturamento** → **Vincular uma conta de faturamento** (ou criar uma, informando o cartão).
2. Ainda em Faturamento → **Orçamentos e alertas** → **Criar orçamento**: valor **US$ 1**, alertas em 50 %, 90 % e 100 %, com e-mail para o grupo. Isso é só aviso: o uso do Maps SDK no mobile não é cobrado, mas o alerta protege de qualquer surpresa.

## 3. Ativar só a API necessária

1. Menu ☰ → **APIs e serviços** → **Biblioteca**.
2. Procure **Maps SDK for Android** → **Ativar**.
3. Não ative mais nenhuma API (não precisamos de Directions, Geocoding nem Places: "Navegar" usa um link, sem chave).

## 4. Build 1 do APK (cria o keystore)

No terminal, em `apps/mobile`:

```bash
npx eas-cli login
npx eas-cli build -p android --profile preview
```

- Se o EAS perguntar se deve **gerar um novo Android Keystore**, responda **sim** (as credenciais ficam guardadas no EAS e não se perdem entre os três).
- Este APK abre normalmente, mas o mapa fica em branco: ainda não há chave. É esperado.

## 5. Pegar o SHA-1 do keystore

1. Abra <https://expo.dev/> → seu projeto **axis** → **Credentials** → **Android**.
2. Em **Application Identifiers**, clique em `com.jvfsccp.axis`.
3. Em **Android Keystore**, copie o **SHA-1 Certificate Fingerprint** (formato `AA:BB:CC:...`).

Alternativa pelo terminal: `npx eas-cli credentials -p android` e escolha o perfil/keystore para ver o SHA-1.

## 6. Criar a chave de API restrita

1. Google Cloud → ☰ → **APIs e serviços** → **Credenciais** → **Criar credenciais** → **Chave de API**.
2. Clique em **Editar chave de API** (ou nos três pontos → Editar).
3. Nome: `axis-android`.
4. **Restrições de aplicativo** → **Apps Android** → **Adicionar um item**:
   - Nome do pacote: `com.jvfsccp.axis`
   - Impressão digital do certificado SHA-1: cole o valor do passo 5.
5. **Restrições de API** → **Restringir chave** → marque só **Maps SDK for Android**.
6. **Salvar**. A restrição pode levar alguns minutos para valer.

Copie a chave (começa com `AIza...`) e **guarde no gerenciador de senhas do grupo**. Nunca a coloque no repositório, em issue, em PR nem em print.

## 7. Cadastrar a chave no EAS (para o build) e no `.env` (para você)

Variável do build, no terminal em `apps/mobile`:

```bash
npx eas-cli env:create --name GOOGLE_MAPS_API_KEY --value "COLE_A_CHAVE_AQUI" --environment preview --visibility sensitive
```

Se o CLI pedir o ambiente ou a visibilidade, escolha **preview** e **sensitive**. A chave acaba embutida no APK de qualquer forma, e por isso a proteção real é a restrição de pacote + SHA-1 do passo 6.

Para rodar localmente (Expo Go não precisa; só se um dia fizer build local), crie `apps/mobile/.env` com `GOOGLE_MAPS_API_KEY=...`. O `.env` é ignorado pelo git.

## 8. Build 2 (agora com a chave)

O `apps/mobile/app.config.ts` já lê `GOOGLE_MAPS_API_KEY`. **Rode sempre de dentro de `apps/mobile`**, nunca da raiz do repositório:

```bash
npx eas-cli build -p android --profile preview
```

Instale o APK pelo link do EAS (ou `adb install app.apk`), faça login e abra uma Visita: a prévia do mapa deve aparecer com o marcador do Cliente e o círculo do raio.

## 9. Se o mapa ficar em branco

Confira, nesta ordem:

| Causa provável | Como verificar |
|---|---|
| Build antigo, anterior à chave | Instale o APK do **build 2**. |
| SHA-1 ou pacote diferentes | A chave tem de usar o SHA-1 da tela **Credentials** do EAS e o pacote `com.jvfsccp.axis`. |
| API não ativada | Google Cloud → APIs e serviços → **APIs ativadas**: tem de listar *Maps SDK for Android*. |
| Billing não vinculado | Faturamento mostra o projeto `axis-maps` ligado a uma conta ativa. |
| Restrição ainda propagando | Espere 5 minutos e abra o app de novo. |
| Variável sem valor no build | `npx eas-cli env:list --environment preview` mostra `GOOGLE_MAPS_API_KEY`. |

Com o aparelho (ou emulador) ligado ao computador, `adb logcat | findstr -i "Google Maps"` mostra mensagens como `Authorization failure` quando a chave ou o SHA-1 não batem.

## 10. Checklist final

- [ ] Projeto `axis-maps` criado e com billing vinculado
- [ ] Orçamento de US$ 1 com alertas por e-mail
- [ ] Só a *Maps SDK for Android* ativada
- [ ] Build 1 feito e SHA-1 copiado
- [ ] Chave restrita ao pacote + SHA-1 + *Maps SDK for Android*
- [ ] Chave no gerenciador de senhas do grupo
- [ ] `GOOGLE_MAPS_API_KEY` no EAS (ambiente `preview`, visibilidade `sensitive`)
- [ ] Build 2 instalado e mapa visível numa Visita

> **Prazo:** faça os passos 1 a 4 **hoje**, enquanto eu implemento o mapa. Os dois builds do EAS podem pegar fila; deixe margem antes do dia 03/12. Se a chave não ficar pronta, o APK funciona sem o mapa (o check-in nunca depende dele) e o mapa continua visível no Expo Go.
