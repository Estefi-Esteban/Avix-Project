document.addEventListener('DOMContentLoaded', () => {
  const toggleButton = document.getElementById('accessibility-toggle');
  const mainContainer = document.querySelector('.main-container');
  const buttons = document.querySelectorAll('.accessibility-btn');

  toggleButton.addEventListener('click', () => {
    if (mainContainer.style.display === 'flex') {
      mainContainer.style.display = 'none';
    } else {
      mainContainer.style.display = 'flex';
    }
  });

  let estado = {};

  const estadoGuardado = localStorage.getItem('accesibilidadEstado');
  if (estadoGuardado) {
    estado = JSON.parse(estadoGuardado);
  }

  let recognition = null;
  if (!('navigation-mode' in estado)) {
    estado['navigation-mode'] = 2;
    ejecutarAccionNivel('navigation-mode', 2);
  }



  buttons.forEach(button => {
    const action = button.dataset.action;
    const modo = button.dataset.modo;

    // SOLO asignar valor por defecto si no existe en estado
    if (!(action in estado)) {
      if (modo === 'nivel') {
        estado[action] = 0;
      } else {
        estado[action] = false;
      }
    }

    // Actualizar UI con el estado cargado o asignado
    if (modo === 'nivel') {
      actualizarNivel(button, estado[action]);
    } else {
      actualizarSimple(button, estado[action]);
    }

    // Listener para cambiar estado y guardar
    button.addEventListener('click', () => {
      if (modo === 'nivel') {
        estado[action] = (estado[action] + 1) % 4;
        actualizarNivel(button, estado[action]);
        ejecutarAccionNivel(action, estado[action]);
      } else {
        estado[action] = !estado[action];
        actualizarSimple(button, estado[action]);
        ejecutarAccionSimple(action, estado[action]);
      }
      // Guardar el estado actualizado en localStorage
      localStorage.setItem('accesibilidadEstado', JSON.stringify(estado));
    });
  });


  function actualizarNivel(button, nivel) {
    const bars = button.querySelectorAll('.level-bar');
    bars.forEach((bar, index) => {
      if (index < nivel) {
        bar.style.backgroundColor = '#007bff';
      } else {
        bar.style.backgroundColor = '#ddd';
      }
    });

    if (nivel > 0) {
      button.classList.add('active');
    } else {
      button.classList.remove('active');
    }
  }

  function actualizarSimple(button, activo) {
    const bar = button.querySelector('.level-bar');
    if (activo) {
      bar.style.backgroundColor = '#007bff';
      button.classList.add('active');
    } else {
      bar.style.backgroundColor = '#ddd';
      button.classList.remove('active');
    }
  }

  function ejecutarAccionNivel(action, nivel) {
    switch (action) {
      case 'contraste':
        aplicarContraste(nivel);
        break;
      case 'agrandar':
        aplicarAgrandarTexto(nivel);
        break;
      case 'espaciado':
        aplicarEspaciadoTexto(nivel);
        break;
      case 'dislexia':
        aplicarFuenteDislexia(nivel);
        break;
      case 'navigation-mode':
        aplicarNavigationMode(nivel);
        break;
    }
  }

  function ejecutarAccionSimple(action, activo) {
    switch (action) {
      case 'animaciones':
        detenerAnimaciones(activo);
        break;
      case 'screen-reader':
        activarLecturaPantalla(activo);
        break;
    }
  }

  // FUNCIONES DE ACCIONES
  function aplicarContraste(nivel) {
    const filtros = ["", "contrast(1.2)", "contrast(1.5)", "contrast(2)"];
    document.documentElement.style.filter = filtros[nivel];
  }

  function aplicarAgrandarTexto(nivel) {
    const tamaños = ["", "110%", "130%", "150%"];
    document.documentElement.style.fontSize = tamaños[nivel];
  }

  function aplicarEspaciadoTexto(nivel) {
    const lineHeights = ["", "1.5", "1.8", "2"];
    const letterSpacings = ["", "1px", "2px", "3px"];
    document.documentElement.style.lineHeight = lineHeights[nivel];
    document.documentElement.style.letterSpacing = letterSpacings[nivel];
  }

  function aplicarFuenteDislexia(nivel) {
    if (nivel === 0) {
      document.documentElement.style.fontFamily = "";
    } else {
      document.documentElement.style.fontFamily = "'Comic Sans MS', 'Arial', sans-serif";
    }
  }

  // Modo de navegación
  function aplicarNavigationMode(nivel) {
    switch (nivel) {
      case 0:
        document.body.setAttribute("data-navigation-mode", "normal");
        console.log("Modo de navegación activado: Normal");
        break;
      case 1:
        document.body.setAttribute("data-navigation-mode", "keyboard");
        console.log("Modo de navegación activado: Teclado");
        activarNavegacionPorTeclado();
        break;
      case 2:
        document.body.setAttribute("data-navigation-mode", "voice");
        console.log("Modo de navegación activado: Voz");
        activarNavegacionPorVoz(true);
        break;
      case 3:
        document.body.setAttribute("data-navigation-mode", "combined");
        console.log("Modo de navegación activado: Combinado");
        activarNavegacionPorTeclado();
        activarNavegacionPorVoz(true);
        break;
    }
  }

  // Lectura de pantalla
  function activarLecturaPantalla(activo) {
    if (activo) {
      document.body.addEventListener('mouseover', mouseoverHandler);
      console.log('Lectura de pantalla activada (modo por mouse)');
    } else {
      document.body.removeEventListener('mouseover', mouseoverHandler);
      window.speechSynthesis.cancel();
      console.log('Lectura de pantalla desactivada');
    }
  }

  let ultimaLectura = '';

  function mouseoverHandler(event) {
    const target = event.target.closest('[data-lectura], [aria-label], [alt]');
    if (target) {
      let texto = target.dataset.lectura || target.getAttribute('aria-label') || target.getAttribute('alt');

      if (texto && texto !== ultimaLectura) {
        const utterance = new SpeechSynthesisUtterance(texto);
        utterance.lang = 'es-ES';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
        ultimaLectura = texto;
      }
    }
  }



  function detenerAnimaciones(activo) {
    if (activo) {
      const style = document.createElement('style');
      style.id = 'stop-animations';
      style.innerHTML = `* {
        animation: none !important;
        transition: none !important;
      }`;
      document.head.appendChild(style);
    } else {
      const style = document.getElementById('stop-animations');
      if (style) style.remove();
    }
  }

  // Navegación por voz
  function activarNavegacionPorVoz(activo) {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      console.warn('API de reconocimiento de voz no soportada');
      return;
    }

    if (activo) {
      recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
      recognition.lang = 'es-ES';
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const comando = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
        console.log('Comando de voz recibido:', comando);
        procesarComandoVoz(comando);
      };

      recognition.onend = () => {
        console.log('Reconocimiento de voz finalizado, reiniciando...');
        if (estado['navigation-mode'] >= 2) recognition.start();
      };

      recognition.onerror = (event) => {
        console.error('Error en el reconocimiento de voz:', event.error);
      };

      recognition.start();
      console.log('Reconocimiento de voz activado');
    } else if (recognition) {
      recognition.stop();
      console.log('Reconocimiento de voz desactivado');
    }
  }

  function palabraANumero(palabra) {
    const map = {
      'uno': 1,
      'dos': 2,
      'tres': 3,
      'cuatro': 4,
      'cinco': 5,
      'seis': 6,
      'siete': 7,
      'ocho': 8,
      'nueve': 9,
      'diez': 10
    };
    return map[palabra] || null;
  }

  function procesarComandoVoz(comando) {
    comando = comando.toLowerCase();
    console.log('Comando voz (dashboard):', comando);

    // Navegación general
    if (comando.includes('inicio')) window.location.href = '/';
    if (comando.includes('dashboard')) window.location.href = '/dashboard/';
    if (comando.includes('chat')) window.location.href = '/chat/';
    if (comando.includes('cerrar sesión')) document.getElementById('logout').click();
    if (comando.includes('accesibilidad')) document.getElementById('accessibility-toggle').click();

    // Desplazamiento
    if (comando.includes('bajar') || comando.includes('abajo')) window.scrollBy(0, window.innerHeight / 2);
    if (comando.includes('subir') || comando.includes('arriba')) window.scrollBy(0, -window.innerHeight / 2);

    // Accesibilidad
    if (comando.includes('contraste')) ejecutarAccionNivel('contraste', 1);
    if (comando.includes('agrandar')) ejecutarAccionNivel('agrandar', 1);
    if (comando.includes('espaciado')) ejecutarAccionNivel('espaciado', 1);
    if (comando.includes('modo navegación')) ejecutarAccionNivel('navigation-mode', 1);
    if (comando.includes('lectura de pantalla')) activarLecturaPantalla(true);
    if (comando.includes('parar lectura')) activarLecturaPantalla(false);
    if (comando.includes('detener animaciones')) ejecutarAccionSimple('animaciones', true);
    if (comando.includes('dislexia')) ejecutarAccionNivel('dislexia', 1);

    // Consejos
    if (comando.includes('mostrar consejo') || comando.includes('ver consejo')) {
      document.getElementById('consejoDia').scrollIntoView({ behavior: 'smooth' });
    }

    // --- Ejercicios ---
    const ejercicioMatch = comando.match(/ejercicio\s*(número\s*)?(\d+|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)/);
    if (ejercicioMatch) {
      let numero = ejercicioMatch[2];
      if (isNaN(numero)) {
        numero = palabraANumero(numero);
      } else {
        numero = parseInt(numero, 10);
      }

      if (numero !== null) {
        const ejercicioIndex = numero - 1;
        const ejercicioCards = document.querySelectorAll('.ejercicio-card');
        if (ejercicioCards[ejercicioIndex]) {
          const card = ejercicioCards[ejercicioIndex];

          if (comando.includes('completar')) {
            const btnCompletar = card.querySelector('button:nth-of-type(2)');
            if (btnCompletar) btnCompletar.click();
            console.log(`Completando ejercicio ${numero}`);
          } else if (comando.includes('descargar')) {
            const btnDescargar = card.querySelector('button:nth-of-type(1)');
            if (btnDescargar) btnDescargar.click();
            console.log(`Descargando ejercicio ${numero}`);
          } else {
            card.scrollIntoView({ behavior: 'smooth' });
            console.log(`Visualizando ejercicio ${numero}`);
          }
          return; // Salimos para no procesar más comandos en este evento
        } else {
          console.log(`No existe el ejercicio número ${numero}`);
        }
      }
    }

    const noticiaMatch = comando.match(/noticia\s*(número\s*)?(\d+|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)/);
    if (noticiaMatch) {
      let numero = noticiaMatch[2];
      if (isNaN(numero)) {
        numero = palabraANumero(numero);
      } else {
        numero = parseInt(numero, 10);
      }

      if (numero !== null) {
        const noticiaIndex = numero - 1;
        const noticiaCards = document.querySelectorAll('.news-card');
        if (noticiaCards[noticiaIndex]) {
          const enlace = noticiaCards[noticiaIndex].querySelector('a');
          if (enlace) {
            enlace.click();
            console.log(`Navegando a la noticia ${numero}`);
            return; // Salimos para no procesar más comandos en este evento
          }
        } else {
          console.log(`No existe la noticia número ${numero}`);
        }
      }
    }
  }

  // Función para navegar entre los enlaces
  function navegarEnlaces(direccion) {
    const enlaces = document.querySelectorAll('a');
    let index = -1;

    enlaces.forEach((enlace, i) => {
      if (enlace === document.activeElement) {
        index = i;
      }
    });

    if (direccion === 'next') {
      index = (index + 1) % enlaces.length; // Ir al siguiente enlace
    } else if (direccion === 'previous') {
      index = (index - 1 + enlaces.length) % enlaces.length; // Ir al enlace anterior
    }

    const enlace = enlaces[index];
    if (enlace) {
      enlace.focus();
      enlace.style.backgroundColor = 'yellow'; // Resaltar el enlace seleccionado
    }
  }

  function realizarClickEnEnlace() {
    const enlaceActivo = document.activeElement;
    if (enlaceActivo && enlaceActivo.tagName === 'A') {
      enlaceActivo.click();
    }
  }

  // Navegación por teclado
  function activarNavegacionPorTeclado() {
    let index = 0; // Posición del enlace actual
    const enlaces = document.querySelectorAll('a');

    document.addEventListener('keydown', function (event) {
      if (event.key === "ArrowDown") {
        if (index < enlaces.length - 1) {
          index++;
          enlaces[index].focus(); // Navegar hacia el siguiente enlace
          enlaces[index].style.backgroundColor = 'yellow'; // Resaltar el enlace
        }
      } else if (event.key === "ArrowUp") {
        if (index > 0) {
          index--;
          enlaces[index].focus(); // Navegar hacia el enlace anterior
          enlaces[index].style.backgroundColor = 'yellow'; // Resaltar el enlace
        }
      } else if (event.key === "Enter") {
        enlaces[index].click();
      }
    });
  }

});
