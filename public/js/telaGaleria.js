const botaoAdicionar = document.getElementById("adicionarImagem");
const inputImagem = document.getElementById("inputImagem");
const galeria = document.getElementById("galeria");

// ELEMENTOS DO MODAL
const modal = document.getElementById("modalImagem");
const imagemAmpliada = document.getElementById("imagemAmpliada");
const dataImagem = document.getElementById("dataImagem");
const horaImagem = document.getElementById("horaImagem");
const fecharModal = document.getElementById("fecharModal");
const botaoExcluir = document.getElementById("excluirImagem");

// imagem que está aberta no modal (usada pelo botão de excluir)
let imagemSelecionada = null;

// CARROSSEL (página inicial)
const carrosselImagens = document.getElementById("carrosselImagens");

/* ---------------- GALERIA (só roda na página da galeria) ---------------- */

function adicionarImagemNaTela(id, caminho, dataUpload) {
    const item = document.createElement("div");
    item.classList.add("imagem-item");

    const imagem = document.createElement("img");
    imagem.src = caminho;
    imagem.alt = "Imagem da galeria";
    imagem.dataset.id = id;
    imagem.dataset.data = dataUpload || "";

    item.appendChild(imagem);
    galeria.prepend(item);
}

async function carregarImagens() {
    try {
        const resposta = await fetch("/listar-imagens");
        const imagens = await resposta.json();

        galeria.innerHTML = "";
        imagens.forEach(function (item) {
            adicionarImagemNaTela(item.id, item.caminho, item.data_upload);
        });
    } catch (erro) {
        console.error("Erro ao carregar imagens:", erro);
    }
}

if (galeria) {

    if (botaoAdicionar && inputImagem) {
        botaoAdicionar.addEventListener("click", function () {
            inputImagem.click();
        });

        inputImagem.addEventListener("change", async function () {
            const arquivo = this.files[0];
            if (!arquivo) return;

            const formulario = new FormData();
            formulario.append("imagem", arquivo);

            try {
                const resposta = await fetch("/adicionar-imagem", {
                    method: "POST",
                    body: formulario
                });
                const resultado = await resposta.json();

                if (resultado.sucesso) {
                    adicionarImagemNaTela(
                        resultado.imagem.id,
                        resultado.imagem.caminho,
                        resultado.imagem.data_upload
                    );
                } else {
                    alert("Não foi possível adicionar a imagem.");
                }
            } catch (erro) {
                console.error("Erro ao enviar imagem:", erro);
                alert("Erro ao adicionar imagem.");
            }

            inputImagem.value = "";
        });
    }

    galeria.addEventListener("click", function (event) {
        const imagem = event.target.closest(".imagem-item img");
        if (!imagem) return;

        imagemSelecionada = imagem;
        imagemAmpliada.src = imagem.src;
        const data = imagem.dataset.data;

        let textoData = "Não disponível";
        let textoHora = "Não disponível";

        if (data) {
            const dataFormatada = new Date(data.replace(" ", "T"));
            if (!isNaN(dataFormatada.getTime())) {
                textoData = dataFormatada.toLocaleDateString("pt-BR");
                textoHora = dataFormatada.toLocaleTimeString("pt-BR");
            }
        }

        dataImagem.textContent = textoData;
        horaImagem.textContent = textoHora;
        modal.showModal();
    });

    if (fecharModal) {
        fecharModal.addEventListener("click", function () {
            modal.close();
        });
    }

    if (botaoExcluir) {
        botaoExcluir.addEventListener("click", async function () {
            if (!imagemSelecionada) return;

            const confirmou = confirm("Tem certeza de que deseja excluir esta imagem? Ela será apagada da galeria definitivamente.");
            if (!confirmou) return;

            botaoExcluir.disabled = true;

            try {
                const resposta = await fetch("/imagens/" + imagemSelecionada.dataset.id, {
                    method: "DELETE"
                });
                const resultado = await resposta.json();

                if (resultado.sucesso) {
                    imagemSelecionada.closest(".imagem-item").remove();
                    imagemSelecionada = null;
                    modal.close();
                } else {
                    alert(resultado.erro || "Não foi possível excluir a imagem.");
                }
            } catch (erro) {
                console.error("Erro ao excluir imagem:", erro);
                alert("Erro ao excluir imagem.");
            }

            botaoExcluir.disabled = false;
        });
    }

    carregarImagens();
}

/* ---------------- CARROSSEL (só roda na página inicial) ---------------- */
function iniciarCarrossel(slider) {
    const track = slider.querySelector(".container-images");
    const btnPrev = slider.querySelector(".prev-button");
    const btnNext = slider.querySelector(".next-button");
    const viewport = slider.querySelector(".viewport");
    let posicao = 0;

    function getSlides() {
        return track.querySelectorAll(".mat");
    }

    function getPasso() {
        const slides = getSlides();
        if (!slides.length) return 0;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return slides[0].offsetWidth + gap;
    }

    // largura total da fila = (nº de fotos × passo) − último gap
    function getMaxScroll() {
        const slides = getSlides();
        if (!slides.length) return 0;
        const passo = getPasso();
        const gap = passo - slides[0].offsetWidth;
        const total = slides.length * passo - gap;
        return Math.max(total - viewport.clientWidth, 0);
    }

    function atualizar() {
        const max = getMaxScroll();
        posicao = Math.min(Math.max(posicao, 0), max);
        track.style.transform = "translateX(-" + posicao + "px)";

        btnPrev.style.display = posicao > 0 ? "block" : "none";
        btnNext.style.display = posicao < max - 1 ? "block" : "none";

        console.log("slides:", getSlides().length,
                    "viewport:", viewport.clientWidth,
                    "max:", max);
    }

    btnNext.addEventListener("click", function () {
        posicao += getPasso();
        atualizar();
    });

    btnPrev.addEventListener("click", function () {
        posicao -= getPasso();
        atualizar();
    });

    window.addEventListener("resize", atualizar);

    atualizar();
}
async function carregarImagensCarrossel() {
    if (!carrosselImagens) return;

    try {
        const resposta = await fetch("/listar-imagens");
        const imagens = await resposta.json();

        carrosselImagens.innerHTML = "";

        imagens.forEach(function (item) {
            const div = document.createElement("div");
            div.classList.add("mat");

            const img = document.createElement("img");
            img.src = item.caminho;
            img.alt = "Foto de uma oficina do IFSC 60+";

            div.appendChild(img);
            carrosselImagens.appendChild(div);
        });

        iniciarCarrossel(carrosselImagens.parentElement.parentElement);

    } catch (erro) {
        console.error("Erro ao carregar imagens do carrossel:", erro);
    }
}

if (carrosselImagens) {
    carregarImagensCarrossel();
}