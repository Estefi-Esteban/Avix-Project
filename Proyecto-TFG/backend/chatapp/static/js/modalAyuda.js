// Abrir el modal de ayuda
document.getElementById('botonAyuda').addEventListener('click', function () {
    console.log("Botón de ayuda clickeado");
    document.getElementById('ayudaModal').classList.add('active');

    const welcomeMessage = document.getElementById('welcomeMessage');
    if (welcomeMessage) {
        welcomeMessage.style.display = 'none';
    }
});


// Cerrar el modal
function cerrarModalAyuda() {
    document.getElementById('ayudaModal').style.display = 'none';
    verificarChatYMostrarBienvenida();
}

// Funcionalidad para que cada pregunta aparezca con un deplegable en el que se muestra la respuesta
document.querySelectorAll('.faq-question').forEach(btn => {
    btn.addEventListener('click', function () {
        this.classList.toggle('active');
        const icon = this.querySelector('i');
        if (icon.classList.contains('fa-chevron-down')) {
            icon.classList.replace('fa-chevron-down', 'fa-chevron-up');
        } else {
            icon.classList.replace('fa-chevron-up', 'fa-chevron-down');
        }
    });
});

// Cerrar al hacer click fuera del modal
window.addEventListener('click', function (event) {
    const ayudaModal = document.getElementById('ayudaModal');

    if (ayudaModal && event.target === ayudaModal) {
        ayudaModal.style.display = 'none';
        verificarChatYMostrarBienvenida();
    }
});
