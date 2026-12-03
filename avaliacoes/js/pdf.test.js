const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function carregarPdf(globais = {}) {
    const codigo = fs.readFileSync(require('node:path').join(__dirname, 'pdf.js'), 'utf8');
    const contexto = vm.createContext({ ...globais });
    vm.runInContext(`${codigo}\nthis.pdf = PdfAvaliacao;`, contexto);
    return contexto.pdf;
}

test('prepara respostas objetivas e discursivas sem alterar os campos originais', () => {
    const campos = [
        { type: 'text', tagName: 'INPUT', value: 'Ana', className: 'nome' },
        { type: 'date', tagName: 'INPUT', value: '2026-12-03', className: 'data' },
        { type: 'radio', tagName: 'INPUT', checked: true },
        { type: 'radio', tagName: 'INPUT', checked: false },
        { type: 'textarea', tagName: 'TEXTAREA', value: 'Primeira linha\nSegunda linha', rows: 7, className: 'resposta' }
    ];
    const substituicoes = [];
    const copia = {
        querySelectorAll: () => campos.map(campo => ({
            ...campo,
            replaceWith: texto => substituicoes.push(texto)
        }))
    };
    const original = {
        cloneNode: () => copia,
        querySelectorAll: () => campos
    };
    const pdf = carregarPdf({
        document: { createElement: tagName => ({ tagName, style: {} }) }
    });

    assert.equal(pdf.prepararProva(original), copia);
    assert.deepEqual(substituicoes.map(texto => texto.textContent), [
        'Ana', '03/12/2026', '(X)', '( )', 'Primeira linha\nSegunda linha'
    ]);
    assert.equal(substituicoes[4].style.whiteSpace, 'pre-wrap');
    assert.equal(campos[4].value, 'Primeira linha\nSegunda linha');
});

test('restaura rolagem e botões quando a geração falha', async () => {
    const botoes = [{ disabled: false }, { disabled: false }];
    const mensagem = {};
    const movimentos = [];
    const janela = {
        scrollX: 12,
        scrollY: 800,
        scrollTo: (x, y) => movimentos.push([x, y])
    };
    const trabalhador = {
        set: () => trabalhador,
        from: () => trabalhador,
        outputPdf: async () => { throw new Error('falha simulada'); }
    };
    const pdf = carregarPdf({
        window: janela,
        document: {},
        html2pdf: () => trabalhador
    });
    const prova = { cloneNode: () => ({ querySelectorAll: () => [] }), querySelectorAll: () => [] };

    await assert.rejects(pdf.gerarPdf({ arquivo: 'prova.pdf', prova, mensagem, botoes }), /falha simulada/);
    assert.deepEqual(movimentos, [[0, 0], [12, 800]]);
    assert.ok(botoes.every(botao => !botao.disabled));
});

test('descarta o PDF quando a validação detecta alteração na prova', async () => {
    const botoes = [{ disabled: false }];
    const trabalhador = {
        set: () => trabalhador,
        from: () => trabalhador,
        outputPdf: async () => 'pdf desatualizado'
    };
    const pdf = carregarPdf({
        window: { scrollX: 0, scrollY: 0, scrollTo: () => {} },
        document: {},
        html2pdf: () => trabalhador
    });
    const prova = { cloneNode: () => ({ querySelectorAll: () => [] }), querySelectorAll: () => [] };

    await assert.rejects(pdf.gerarPdf({
        arquivo: 'prova.pdf', prova, mensagem: {}, botoes,
        validar: () => { throw new Error('prova alterada'); }
    }), /prova alterada/);
    assert.equal(botoes[0].disabled, false);
});
