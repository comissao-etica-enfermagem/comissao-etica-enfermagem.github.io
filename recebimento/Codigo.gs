/**
 * Comissão de Ética de Enfermagem — RECEBIMENTO DE RELATOS
 *
 * Projeto Apps Script VINCULADO à planilha de relatos
 * (na planilha: Extensões > Apps Script).
 *
 * Implantação: App da Web
 *   - Executar como: Eu (conta dona da planilha)
 *   - Quem pode acessar: Qualquer pessoa
 *
 * Propriedades do script (Configurações do projeto > Propriedades do script), todas opcionais:
 *   EMAILS_NOTIFICACAO  e-mails separados por vírgula que recebem aviso de novo relato
 *                       (o aviso traz só o protocolo, nunca o conteúdo do relato)
 *   URL_PAINEL          link do painel da comissão, incluído no aviso
 */

const ABA_RELATOS = 'Relatos';

// A ordem aqui define as colunas da planilha. O painel localiza as colunas pelo
// TÍTULO, então mantenha os títulos iguais em recebimento/Codigo.gs e painel/Codigo.gs.
const CAMPOS = [
  ['protocolo', 'Protocolo'],
  ['recebidoEm', 'Recebido em'],
  ['dataOcorrencia', 'Data da ocorrência'],
  ['horaOcorrencia', 'Hora da ocorrência'],
  ['setor', 'Setor'],
  ['categoria', 'Categoria profissional envolvida'],
  ['envolvePaciente', 'Envolveu assistência ao paciente'],
  ['pacienteNome', 'Paciente – nome'],
  ['pacienteNascimento', 'Paciente – data de nascimento'],
  ['pacienteProntuario', 'Paciente – nº do prontuário'],
  ['situacao', 'Situação identificada'],
  ['descricao', 'Descrição da ocorrência'],
  ['denuncianteNome', 'Denunciante – nome'],
  ['denuncianteNascimento', 'Denunciante – data de nascimento'],
  ['denuncianteCoren', 'Denunciante – Coren'],
  ['denuncianteSetor', 'Denunciante – setor'],
  ['status', 'Status'],
  ['responsavel', 'Responsável'],
  ['observacoes', 'Observações da comissão'],
  ['atualizadoEm', 'Atualizado em'],
  ['atualizadoPor', 'Atualizado por'],
];

const SITUACOES = [
  'Negligência, imprudência ou imperícia suspeita',
  'Risco à segurança do paciente',
  'Falha nos registros de enfermagem (falsificação ou irregularidade)',
  'Omissão de assistência',
  'Violação do sigilo profissional',
];

const LIMITES = {
  dataOcorrencia: 10, horaOcorrencia: 5, setor: 120, categoria: 80, envolvePaciente: 3,
  pacienteNome: 150, pacienteNascimento: 10, pacienteProntuario: 40, situacao: 220,
  descricao: 5000, denuncianteNome: 150, denuncianteNascimento: 10, denuncianteCoren: 30,
  denuncianteSetor: 120,
};

/* ---------------- Entradas do app da Web ---------------- */

// Serve o formulário quando ele é aberto direto pela URL do Apps Script
// (só se o arquivo HTML "Formulario" tiver sido criado no projeto).
function doGet() {
  try {
    return HtmlService.createHtmlOutputFromFile('Formulario')
      .setTitle('Relato Ético · Comissão de Ética de Enfermagem')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (e) {
    return ContentService.createTextOutput('Serviço de recebimento de relatos ativo.');
  }
}

// Recebe envios quando o formulário está hospedado fora do Apps Script.
function doPost(e) {
  try {
    const dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_(registrarRelato(dados));
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}

/* ---------------- Registro ---------------- */

// Chamado pelo formulário (google.script.run) ou pelo doPost.
function registrarRelato(entrada) {
  entrada = entrada || {};

  // Armadilha anti-robô: campo invisível preenchido => finge sucesso e descarta.
  if (entrada.site) return { ok: true, protocolo: 'CEE-0000-00000' };

  const d = validar_(entrada);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let protocolo;
  try {
    const aba = obterAba_();
    protocolo = proximoProtocolo_();
    const linha = CAMPOS.map(([chave]) => {
      if (chave === 'protocolo') return protocolo;
      if (chave === 'recebidoEm') return new Date();
      if (chave === 'status') return 'Recebido';
      if (chave in d) return texto_(d[chave]);
      return '';
    });
    aba.appendRow(linha);
  } finally {
    lock.releaseLock();
  }
  notificar_(protocolo);
  return { ok: true, protocolo: protocolo };
}

function validar_(e) {
  const d = {};
  Object.keys(LIMITES).forEach(k => {
    d[k] = String(e[k] == null ? '' : e[k]).trim().slice(0, LIMITES[k]);
  });
  const faltando = [];
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(d.dataOcorrencia)) faltando.push('data da ocorrência');
  if (d.setor.length < 2) faltando.push('setor');
  if (d.envolvePaciente !== 'SIM' && d.envolvePaciente !== 'NÃO') faltando.push('envolvimento do paciente');
  if (d.envolvePaciente === 'SIM' && d.pacienteNome.length < 3) faltando.push('nome do paciente');
  const situacaoOk = SITUACOES.indexOf(d.situacao) >= 0 || /^Outro: .{3,}/.test(d.situacao);
  if (!situacaoOk) faltando.push('situação identificada');
  if (d.descricao.length < 30) faltando.push('descrição');
  if (faltando.length) throw new Error('Campos obrigatórios ausentes: ' + faltando.join(', ') + '.');
  if (d.envolvePaciente !== 'SIM') {
    d.pacienteNome = d.pacienteNascimento = d.pacienteProntuario = '';
  }
  return d;
}

/* ---------------- Apoio ---------------- */

function obterAba_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  const planilha = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA_RELATOS);
  if (!aba) {
    aba = planilha.insertSheet(ABA_RELATOS);
    aba.getRange(1, 1, 1, CAMPOS.length)
      .setValues([CAMPOS.map(c => c[1])])
      .setFontWeight('bold').setBackground('#0f5c58').setFontColor('#ffffff');
    aba.setFrozenRows(1);
    aba.setFrozenColumns(1);
  }
  return aba;
}

// CEE-2026-00001, sequência reiniciada a cada ano. Chamar só dentro do lock.
function proximoProtocolo_() {
  const props = PropertiesService.getScriptProperties();
  const ano = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy');
  const chave = 'SEQ_' + ano;
  const n = Number(props.getProperty(chave) || 0) + 1;
  props.setProperty(chave, String(n));
  return 'CEE-' + ano + '-' + ('00000' + n).slice(-5);
}

// Grava sempre como texto: preserva zeros à esquerda (prontuário, Coren) e impede
// que um texto começando com =, +, - ou @ vire fórmula na planilha.
function texto_(v) {
  return v === '' ? '' : "'" + v;
}

function notificar_(protocolo) {
  try {
    const props = PropertiesService.getScriptProperties();
    const emails = props.getProperty('EMAILS_NOTIFICACAO');
    if (!emails) return;
    const painel = props.getProperty('URL_PAINEL');
    MailApp.sendEmail({
      to: emails,
      subject: 'Novo relato ético recebido: ' + protocolo,
      body: 'Um novo relato foi registrado com o protocolo ' + protocolo + '.\n\n' +
        (painel ? 'Acesse o painel da comissão para analisar: ' + painel + '\n\n' : '') +
        'Por sigilo, o conteúdo do relato não é enviado por e-mail.',
    });
  } catch (err) {
    console.error('Falha ao notificar: ' + err);
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Rode uma vez pelo editor para criar a aba e autorizar o script.
function configurarPlanilha() {
  obterAba_();
}
