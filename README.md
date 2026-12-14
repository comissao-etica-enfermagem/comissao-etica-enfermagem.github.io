# App de Relatos Éticos: Comissão de Ética de Enfermagem

Substitui o Google Forms por um formulário em etapas, com cara de aplicativo, e um painel
para a comissão acompanhar os relatos. A página fica no GitHub Pages e os dados ficam numa
planilha da conta Google do Instituto, sem servidor e sem custo.

```
index.html     formulário público (publicado no GitHub Pages)
demo/          demonstração com formulário + painel e dados fictícios
implantacao/   guia passo a passo, com botões de copiar, para a presidente instalar
qrcode/        cartaz A4 com QR Code do formulário (HTML, PDF, PNG e SVG)
panfleto/      panfleto A4 ilustrado com QR Code (HTML e PDF)
recebimento/   Apps Script que grava na planilha e gera o nº de protocolo
painel/        área restrita da comissão (status, responsável, observações)
og.png         imagem da prévia do link no WhatsApp
```

- **Formulário:** `https://comissao-etica-enfermagem.github.io/`
- **Demonstração:** `https://comissao-etica-enfermagem.github.io/demo/`
- **Cartaz com QR Code:** `https://comissao-etica-enfermagem.github.io/qrcode/`
- **Panfleto:** `https://comissao-etica-enfermagem.github.io/panfleto/`
- **Guia de instalação:** `https://comissao-etica-enfermagem.github.io/implantacao/`

## Quem é dono de quê

| Parte | Proprietário | Outros acessos |
|---|---|---|
| Planilha de relatos | Presidente da comissão | Secretária como Editora |
| Apps Script (recebimento e painel) | Presidente da comissão | Nenhum |
| Código e site (este repositório) | TI | — |

A TI não tem acesso à planilha nem aos scripts, então os relatos ficam só com a comissão, como o
formulário promete. Para atualizar o código, a TI publica aqui e envia o arquivo novo à
presidente, que o cola no Apps Script e cria uma nova versão da implantação (veja
[Atualizações](#atualizações)).

## Como funciona

```
Profissional ──► Formulário (GitHub Pages) ──► Apps Script "Recebimento" ──► Planilha "Relatos"
                                              (executa como a conta dona)      ▲
                                                                               │ lê/edita
Membro da comissão ──► Apps Script "Painel" (executa como quem acessa) ────────┘
```

- **Protocolo**: cada relato recebe `CEE-AAAA-NNNNN` (sequência anual), exibido na tela final.
- **Acesso ao painel = compartilhamento da planilha.** O painel roda com a conta de quem abre,
  então só vê os relatos quem tiver a planilha compartilhada como **Editor**. Para incluir ou
  remover um membro da comissão, mude o compartilhamento da planilha. Não há senha extra para manter.
- **Sigilo**: o e-mail de aviso (opcional) leva só o protocolo, nunca o conteúdo. Todo texto é
  gravado como texto puro (preserva zeros do prontuário e bloqueia fórmulas maliciosas).

## Implantação (cerca de 20 minutos)

Feita pela **presidente da comissão, na conta Google dela**, seguindo o guia em
[implantacao/](implantacao/index.html). Os passos abaixo são o mesmo roteiro, em versão técnica.

### 1. Planilha + Recebimento

1. Crie uma planilha Google chamada, por exemplo, `Relatos – Comissão de Ética`.
2. Na planilha: **Extensões > Apps Script**.
3. Substitua o conteúdo de `Código.gs` pelo de [recebimento/Codigo.gs](recebimento/Codigo.gs).
4. (Opcional) **+ > HTML**, nome `Formulario`, e cole [index.html](index.html). Só serve como
   endereço reserva do formulário dentro do próprio Apps Script.
5. Em **Configurações do projeto**, marque "Mostrar arquivo de manifesto `appsscript.json`" e cole
   [recebimento/appsscript.json](recebimento/appsscript.json).
6. No editor, selecione a função `configurarPlanilha` e clique **Executar**. Autorize. A aba
   `Relatos` é criada.
7. **Implantar > Nova implantação > App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
8. Copie a URL (termina em `/exec`). Ela é usada no passo 3.

Opcional, em **Configurações do projeto > Propriedades do script**:

| Propriedade          | Exemplo                                 | Para quê                            |
|----------------------|-----------------------------------------|-------------------------------------|
| `EMAILS_NOTIFICACAO` | `comissao@instituto.org.br`             | Aviso por e-mail a cada novo relato |
| `URL_PAINEL`         | URL do painel (passo 2)                 | Link incluído no aviso              |

### 2. Painel da comissão

1. Abra [script.google.com](https://script.google.com) > **Novo projeto** (projeto separado).
2. Cole [painel/Codigo.gs](painel/Codigo.gs) em `Código.gs`, crie o HTML `Painel` com
   [painel/Painel.html](painel/Painel.html) e o manifesto com [painel/appsscript.json](painel/appsscript.json).
3. **Propriedades do script**: `PLANILHA_ID` = o trecho da URL da planilha entre `/d/` e `/edit`.
4. **Implantar > Nova implantação > App da Web**
   - Executar como: **Usuário que acessa o app da Web**
   - Quem pode acessar: **Qualquer pessoa com Conta do Google**
     (ou só o domínio do Instituto, se for Google Workspace)
5. Compartilhe a **planilha** (não o script) como Editor com cada membro da comissão.
6. Envie a URL do painel para a comissão. No primeiro acesso o Google pede autorização.
   Em contas fora do Workspace pode aparecer o aviso "app não verificado"; basta clicar em
   *Avançado > Acessar*.

### 3. Ligar o formulário do GitHub Pages ao Apps Script

Em [index.html](index.html), no início do `<script>`, cole a URL do passo 1.8 e publique
(commit + push):

```js
const ENDPOINT = 'https://script.google.com/macros/s/.../exec';
```

A faixa amarela de "demonstração" some e os relatos passam a chegar na planilha. A demonstração
em `/demo/` continua funcionando com dados fictícios, porque força o modo demonstração (`?demo`).

### 4. Trocar o link

Substitua o link do Google Forms pelo do GitHub Pages onde ele é divulgado (QR codes,
intranet, grupos). Para virar "ícone" no celular: abrir o link no Chrome > menu > *Adicionar à
tela inicial*.

## Testar localmente

Sirva a pasta com um servidor local (por exemplo `python -m http.server`) e abra `/demo/`.
Sem `ENDPOINT`, o formulário roda em **modo demonstração**: gera um protocolo `DEMO-...`, e o
relato aparece só no painel de demonstração, no mesmo navegador. Nada é enviado à comissão.

## Atualizações

- **Página (index.html, demo/):** commit + push. O GitHub Pages atualiza em 1 a 2 minutos.
- **Apps Script:** depois de colar o código novo, **Implantar > Gerenciar implantações > Editar
  (lápis) > Versão: Nova versão**. A URL continua a mesma.
- Os títulos das colunas em `CAMPOS` precisam ser iguais em `recebimento/Codigo.gs` e
  `painel/Codigo.gs`.

## Diferenças em relação ao Forms original

- O formulário foi dividido em 6 etapas com barra de progresso e tela de revisão antes do envio.
- Os dados do paciente só aparecem quando a resposta é "Sim", e foram separados em nome,
  nascimento e prontuário (antes era um campo único). O nome passa a ser obrigatório nesse caso.
- A **descrição da ocorrência agora é obrigatória** (mínimo de 30 caracteres). No Forms era opcional.
- Foi adicionado o horário (o título do Forms dizia "Data e Horário", mas só pedia a data).
- O setor é escolhido na lista oficial do hospital (com "Outro" para digitar). A lista fica em
  `SETORES`, no início do `<script>` de [index.html](index.html).
- A categoria profissional tem opções prontas e "Outra" para digitar.
- Identificação do denunciante continua opcional, agora em campos separados.
- Foi incluída a declaração de veracidade, obrigatória para enviar.
- Foram corrigidos erros de digitação ("Pronturário", "Risco a segurança").
- O rascunho fica salvo só na aba aberta e some ao fechá-la, pensando em computadores
  compartilhados do hospital.
