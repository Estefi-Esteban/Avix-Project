 const degradados = [
    'gradient-1',
    'gradient-2',
    'gradient-3',
    'gradient-4',
    'gradient-5',
    'gradient-6',
    'gradient-7',
    'gradient-8',
    'gradient-9',
    'gradient-10',
    'gradient-11',
];

const mensajeBienvenida = document.getElementById('welcomeMessage');

function asignarDegradado() {

    const indice = Math.floor(Math.random() * degradados.length);

    degradados.forEach(clase => mensajeBienvenida.classList.remove(clase));

    mensajeBienvenida.classList.add(degradados[indice]);
}

window.addEventListener("load", asignarDegradado);
