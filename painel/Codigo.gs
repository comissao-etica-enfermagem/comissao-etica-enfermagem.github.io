/**
 * Comissão de Ética de Enfermagem — PAINEL DA COMISSÃO
 *
 * Projeto Apps Script SEPARADO (independente, criado em script.google.com).
 *
 * Implantação: App da Web
 *   - Executar como: Usuário que acessa o app da Web
 *   - Quem pode acessar: Qualquer pessoa com Conta do Google
 *
 * Quem controla o acesso é o COMPARTILHAMENTO DA PLANILHA: o painel roda com a conta
 * de quem abre, então só vê os relatos quem tiver a planilha compartilhada com ele
 * (como Editor). Para dar ou tirar acesso de um membro da comissão, basta mudar o
 * compartilhamento da planilha.
 *
 * Propriedade do script obrigatória:
 *   PLANILHA_ID   o ID da planilha (trecho da URL entre /d/ e /edit)
 */

const ABA_RELATOS = 'Relatos';

// Mesmos títulos usados em recebimento/Codigo.gs.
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

const STATUS = ['Recebido', 'Em análise', 'Aguardando informações', 'Encaminhado', 'Concluído', 'Arquivado'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Painel')
    .setTitle('Painel · Comissão de Ética de Enfermagem')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------------- Chamadas do painel (google.script.run) ---------------- */

function carregarPainel() {
  const { aba, colunas } = abrir_();
  const ultima = aba.getLastRow();
  const relatos = [];
  if (ultima >= 2) {
    const valores = aba.getRange(2, 1, ultima - 1, aba.getLastColumn()).getValues();
    valores.forEach(linha => {
      const r = {};
      CAMPOS.forEach(([chave]) => {
        const i = colunas[chave];
        r[chave] = i == null ? '' : serializar_(linha[i]);
      });
      if (r.protocolo) relatos.push(r);
    });
  }
  relatos.reverse(); // mais recentes primeiro
  return {
    usuario: Session.getActiveUser().getEmail(),
    status: STATUS,
    relatos: relatos,
  };
}

function atualizarRelato(protocolo, mudancas) {
  mudancas = mudancas || {};
  if (mudancas.status && STATUS.indexOf(mudancas.status) < 0) throw new Error('Status inválido.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const { aba, colunas } = abrir_();
    const ultima = aba.getLastRow();
    if (ultima < 2) throw new Error('Relato não encontrado.');
    const protocolos = aba.getRange(2, colunas.protocolo + 1, ultima - 1, 1).getValues();
    const idx = protocolos.findIndex(l => String(l[0]) === String(protocolo));
    if (idx < 0) throw new Error('Relato não encontrado.');
    const linha = idx + 2;
    const gravar = (chave, valor) => {
      if (colunas[chave] == null) throw new Error('Coluna "' + chave + '" não encontrada na planilha.');
      aba.getRange(linha, colunas[chave] + 1).setValue(valor);
    };
    if ('status' in mudancas) gravar('status', mudancas.status);
    if ('responsavel' in mudancas) gravar('responsavel', texto_(String(mudancas.responsavel || '').trim().slice(0, 120)));
    if ('observacoes' in mudancas) gravar('observacoes', texto_(String(mudancas.observacoes || '').trim().slice(0, 5000)));
    const agora = new Date();
    gravar('atualizadoEm', agora);
    gravar('atualizadoPor', Session.getActiveUser().getEmail() || 'desconhecido');
    return { ok: true, atualizadoEm: agora.toISOString(), atualizadoPor: Session.getActiveUser().getEmail() };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Apoio ---------------- */

function abrir_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (!id) throw new Error('PLANILHA_ID não configurado nas propriedades do script.');
  let planilha;
  try {
    planilha = SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('SEM_ACESSO');
  }
  const aba = planilha.getSheetByName(ABA_RELATOS);
  if (!aba) throw new Error('A aba "' + ABA_RELATOS + '" ainda não existe. Envie um relato de teste primeiro.');
  const cabecalho = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(String);
  const colunas = {};
  CAMPOS.forEach(([chave, titulo]) => {
    const i = cabecalho.indexOf(titulo);
    if (i >= 0) colunas[chave] = i;
  });
  if (colunas.protocolo == null) throw new Error('Coluna "Protocolo" não encontrada na planilha.');
  return { aba, colunas };
}

// google.script.run não transporta objetos Date.
function serializar_(v) {
  if (v instanceof Date) return v.toISOString();
  return v == null ? '' : String(v);
}

function texto_(v) {
  return v === '' ? '' : "'" + v;
}
