let recognition;
let isManualRecognitionActive = false;

const frasesDeActivacio = {
    'es-ES': 'Hola Cosmos',
    'en-US': 'Hello Cosmos',
    'fr-FR': 'Bonjour Cosmos',
    'de-DE': 'Hallo Kosmos',
    'it-IT': 'Ciao Cosmo',
    'pt-PT': 'Olá Cosmos',
    'ru-RU': 'Привет Космос',
    'zh-CN': '你好，宇宙',
    'ja-JP': '今日はコスモス',
    'ko-KR': '안녕하세요, 우주',
    'ar-SA': 'مرحبًا بالكون',
    'bg-BG': 'Здравей Космос',
    'hi-IN': 'नमस्ते ब्रह्मांड',
    'nl-NL': 'Hallo Kosmos',
    'sv-SE': 'Hej Cosmos',
    'pl-PL': 'Witaj Kosmosie',
};

const palabrasClave = {
    'es-ES': {
        inteligente: "inteligente",
        enviar: "enviar",
        rapida: "rápida",
        limpiar: "limpiar"
    },
    'en-US': {
        inteligente: "smart",
        enviar: "send",
        rapida: "fast",
        limpiar: "clear"
    },
    'fr-FR': {
        inteligente: "intelligent",
        enviar: "envoyer",
        rapida: "rapide",
        limpiar: "effacer"
    },
    'de-DE': {
        inteligente: "intelligent",
        enviar: "senden",
        rapida: "schnell",
        limpiar: "löschen"
    },
    'it-IT': {
        inteligente: "intelligente",
        enviar: "inviare",
        rapida: "veloce",
        limpiar: "pulire"
    },
    'pt-PT': {
        inteligente: "inteligente",
        enviar: "enviar",
        rapida: "rápida",
        limpiar: "limpar"
    },
    'ru-RU': {
        inteligente: "умный",
        enviar: "отправить",
        rapida: "быстрый",
        limpiar: "очистить"
    },
    'zh-CN': {
        inteligente: "智能",
        enviar: "发送",
        rapida: "快速",
        limpiar: "清除"
    },
    'ja-JP': {
        inteligente: "賢い",
        enviar: "送る",
        rapida: "速い",
        limpiar: "クリア"
    },
    'ko-KR': {
        inteligente: "스마트",
        enviar: "보내다",
        rapida: "빠른",
        limpiar: "지우다"
    },
    'ar-SA': {
        inteligente: "ذكي",
        enviar: "إرسال",
        rapida: "سريع",
        limpiar: "مسح"
    },
    'bg-BG': {
        inteligente: "умен",
        enviar: "изпрати",
        rapida: "бърз",
        limpiar: "изчисти"
    },
    'hi-IN': {
        inteligente: "स्मार्ट",
        enviar: "भेजें",
        rapida: "तेज़",
        limpiar: "साफ़ करें"
    },
    'nl-NL': {
        inteligente: "slim",
        enviar: "versturen",
        rapida: "snel",
        limpiar: "wissen"
    },
    'sv-SE': {
        inteligente: "smart",
        enviar: "skicka",
        rapida: "snabb",
        limpiar: "rensa"
    },
    'pl-PL': {
        inteligente: "inteligentny",
        enviar: "wysłać",
        rapida: "szybki",
        limpiar: "czyścić"
    },
};

function iniciarReconocimientoVoz() {
    if (document.getElementById('check_instruciones').checked) {

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        let selectedLang = document.getElementById("language").value || "es-ES";

        if (!SpeechRecognition) {
            console.error("Tu navegador no soporta la API de reconocimiento de voz.");
            return;
        }

        if (recognition) {
            recognition.stop();
        }

        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = selectedLang;

        // Obtener el conjunto de palabras clave para el idioma seleccionado
        const palabras = palabrasClave[selectedLang] || palabrasClave['es-ES']; // Fallback a inglés si no hay coincidencia

        recognition.onresult = function (event) {
            const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
            let activacion = document.getElementById('frase_act').value.toLowerCase();

            if (transcript.includes(activacion)) {
                let text = transcript.split(activacion)[1]?.trim();
                if (text && (text.charAt(0) === "," || text.charAt(0) === ".")) {
                    text = text.substring(1).trim();
                }
                if (text) {
                    document.getElementById("userInput").value += text + " ";
                    if (document.getElementById('check_enviarauto').checked) {
                        sendMessage();
                    }
                }
            } else if (transcript.includes(palabras.inteligente)) {
                seleccionarOpcion('C');
            } else if (transcript.includes(palabras.enviar)) {
                sendMessage();
            } else if (transcript.includes(palabras.rapida)) {
                seleccionarOpcion('R');
            } else if (transcript.includes(palabras.limpiar)) {
                document.getElementById('userInput').value = "";
            }
        };

        recognition.onerror = function (event) {
            console.error("Error en el reconocimiento de voz:", event.error);
            setTimeout(() => {
                if (!isManualRecognitionActive) {
                    recognition.start();
                }
            }, 1000);
        };

        recognition.onend = function () {
            if (!isManualRecognitionActive && document.getElementById('check_instruciones').checked) {
                console.log("Reconocimiento terminado, reiniciando...");
                setTimeout(() => {
                    if (recognition && !isManualRecognitionActive) {
                        recognition.start();
                    }
                }, 1000);
            }
        };

        recognition.start();
    }
}


function startSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Tu navegador no soporta la API de reconocimiento de voz.");
        return;
    }

    if (recognition) {
        recognition.stop();
    }

    isManualRecognitionActive = true;

    const recognitionManual = new SpeechRecognition();
    let selectedLang = document.getElementById("language").value || "es-ES"; // Idioma por defecto
    recognitionManual.lang = selectedLang;
    recognitionManual.interimResults = false;
    recognitionManual.maxAlternatives = 1;

    recognitionManual.onresult = (event) => {
        const text = event.results[0][0].transcript;
        document.getElementById("userInput").value = text;
        if (document.getElementById('check_enviarauto').checked) {
            sendMessage();
        }
        isManualRecognitionActive = false;
        iniciarReconocimientoVoz();

    };

    recognitionManual.onerror = (event) => {
        console.error("Error en el reconocimiento de voz:", event.error);
        isManualRecognitionActive = false;
        iniciarReconocimientoVoz();
    };

    recognitionManual.start();
}


document.addEventListener('DOMContentLoaded', iniciarReconocimientoVoz);

document.getElementById('language').addEventListener('change', function () {
    if (recognition) {
        recognition.stop();
    }
    //frase de cada idioma
    let frase = document.getElementById('frase_act');
    let lenguaje = document.getElementById('language');

    frase.value = frasesDeActivacio[lenguaje.value] || 'Hola Cosmos';


    iniciarReconocimientoVoz();
});

document.getElementById('check_instruciones').addEventListener('change', function () {
    if (this.checked) {
        console.log("Checkbox activado - Iniciando reconocimiento de voz");

        if (recognition) {
            recognition.stop();
            recognition.onend = () => {  
                if (document.getElementById('check_instruciones').checked) { 
                    iniciarReconocimientoVoz();
                }
            };
        } else {
            iniciarReconocimientoVoz();
        }

    } else {
        console.log("Checkbox desactivado - Deteniendo reconocimiento de voz");
        if (recognition) {
            recognition.onend = null; // Evita que se reactive automáticamente
            recognition.stop();
            recognition = null; // Elimina la instancia para evitar reinicios inesperados
        }
    }
});
