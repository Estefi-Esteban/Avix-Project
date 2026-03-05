// Obtener el botón, la barra lateral, el contenido y el área de arrastre
const botonOcultar = document.getElementById('boton-ocultar');
const barra = document.getElementById('barra');
const contenido = document.getElementById('contenido-lateral');
const dragHandle = document.getElementById('drag-handle');
const nuevaConversacionBtn = document.getElementById('Nueva-conversacion');
const wellcome = document.getElementById('welcomeMessage');
const footer = document.getElementById('footer');
let conversacionSeleccionada = null;


function mostrarMenuContextual(event, conversacion) {
    event.preventDefault(); // Evitar el menú predeterminado del navegador
    const menu = document.getElementById("menuContextual");
    
    // Si el menú ya está abierto, lo cerramos
    if (menu.style.display === "block") {
        menu.style.display = "none";
        return;  // Salimos de la función si ya está cerrado
    }

    conversacionSeleccionada = conversacion; // Guardamos la referencia de la conversación seleccionada

    // Posicionar el menú donde se hizo el clic
    menu.style.left = `${event.pageX}px`;
    menu.style.top = `${event.pageY}px`;

    // Mostrar el menú
    menu.style.display = "block";

    // Detener la propagación para que el evento no llegue a window (lo que causaría que se cierre el menú al hacer clic fuera)
    event.stopPropagation();
}

// Ocultar el menú contextual al hacer clic en cualquier parte fuera de él
window.addEventListener('click', (event) => {
    const menu = document.getElementById("menuContextual");

    // Verificamos si el clic fue fuera del menú y lo cerramos
    if (menu.style.display === "block" && !menu.contains(event.target)) {
        menu.style.display = "none";
    }
});


// Función para eliminar conversación
function opcion2() {
    if (conversacionSeleccionada) {
        const confirmacion = confirm("¿Estás seguro de que quieres eliminar esta conversación?");
        if (confirmacion) {
            fetch(`/delete/conversation/${conversacionSeleccionada.dataset.id}/`, {
                method: "DELETE",
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert("✅ Conversación eliminada.");
                    conversacionSeleccionada.remove();
                    conversacionSeleccionada = null;
                } else {
                    alert("❌ Error al eliminar la conversación.");
                }
            })
            .catch(error => {
                console.error("Error en la eliminación de la conversación:", error);
            });
        }
    }
}


// Función para cambiar el nombre de la conversación
function opcion3() {
    if (!conversacionSeleccionada) return;

    const nuevoNombre = prompt("Introduce el nuevo nombre para la conversación:");
    if (nuevoNombre && nuevoNombre.trim() !== "") {
        fetch(`/update/conversation/${conversacionSeleccionada.dataset.id}/`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conversation_title: nuevoNombre }),
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const titulo = conversacionSeleccionada.querySelector('span');
                if (titulo) {
                    titulo.textContent = nuevoNombre;
                    alert("✅ Nombre actualizado.");
                }
            } else {
                alert("❌ Error al actualizar la conversación.");
            }
        })
        .catch(error => {
            console.error("Error al actualizar la conversación:", error);
        });
    } else {
        alert("❌ Se ha cancelado el cambio de nombre.");
    }
}


// Función para ocultar/mostrar la barra lateral
botonOcultar.addEventListener('click', function () {
    const screenWidth = window.innerWidth;

    if (barra.style.width === '0px' || barra.style.width === '') {
        barra.style.display = 'block';
        barra.style.visibility = "visible"; 
        barra.style.width = '200px'; 
        barra.style.opacity = "1";
        botonOcultar.title = "🔲 Ocultar Barra De Navegación";
        contenido.style.marginLeft = '200px';
        wellcome.style.transform = screenWidth < 830 ? 'translate(-20%,50%)':'translate(-30%,-30%)';
    } else {
        barra.style.width = '0px'; 
        barra.style.opacity = "0"; 
        barra.style.display = 'none';
        botonOcultar.title = "🔳 Mostrar Barra De Navegación";
        contenido.style.marginLeft = '0px'; 
        wellcome.style.transform = screenWidth < 830 ? 'translate(-50%,50%)':'translate(-50%,-30%)';
    }
});
