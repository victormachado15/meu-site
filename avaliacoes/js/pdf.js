function criarPdfAvaliacao() {
    function nomeArquivo(prefixo, nome) {
        nome = nome.trim();
        if (!nome) throw new Error('Preencha o nome completo do aluno antes de gerar o PDF.');
        const parte = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').toLowerCase();
        if (!parte) throw new Error('Informe um nome válido para gerar o PDF.');
        return `${prefixo}_${parte}.pdf`;
    }

    function prepararProva(original) {
        const copia = original.cloneNode(true);
        const camposOriginais = original.querySelectorAll('input, textarea');
        copia.querySelectorAll('input, textarea').forEach((campo, indice) => {
            const valor = camposOriginais[indice];
            const texto = document.createElement(campo.type === 'radio' ? 'span' : 'div');
            if (campo.type === 'radio') {
                texto.textContent = valor.checked ? '(X)' : '( )';
                texto.style.flexShrink = '0';
            } else {
                texto.className = campo.className;
                if (campo.tagName === 'TEXTAREA') {
                    texto.style.whiteSpace = 'pre-wrap';
                    texto.style.minHeight = `${campo.rows * 1.5}em`;
                }
                texto.textContent = campo.type === 'date' && valor.value
                    ? valor.value.split('-').reverse().join('/')
                    : valor.value || '—';
            }
            campo.replaceWith(texto);
        });
        return copia;
    }

    async function gerarPdf({ arquivo, prova, mensagem, botoes, validar }) {
        if (typeof html2pdf !== 'function') throw new Error('Não foi possível carregar o gerador de PDF. Verifique a conexão e recarregue a página.');
        mensagem.textContent = 'Gerando PDF. Aguarde...';
        botoes.forEach(botao => { botao.disabled = true; });
        const posicaoX = window.scrollX;
        const posicaoY = window.scrollY;
        try {
            window.scrollTo(0, 0);
            const pdf = await html2pdf().set({
                margin: 8,
                filename: arquivo,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['css', 'legacy'] }
            }).from(prepararProva(prova)).outputPdf('blob');
            if (validar) validar();
            return pdf;
        } finally {
            window.scrollTo(posicaoX, posicaoY);
            botoes.forEach(botao => { botao.disabled = false; });
        }
    }

    function baixarPdf(pdf, arquivo) {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = arquivo;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    async function gerarEbaixarPdf({ prefixo, prova, mensagem, botoes }) {
        const arquivo = nomeArquivo(prefixo, document.getElementById('alunoNome').value);
        const pdf = await gerarPdf({ arquivo, prova, mensagem, botoes });
        baixarPdf(pdf, arquivo);
        mensagem.textContent = `PDF gerado: ${arquivo}`;
    }

    return { nomeArquivo, prepararProva, gerarPdf, baixarPdf, gerarEbaixarPdf };
}

const PdfAvaliacao = criarPdfAvaliacao();
