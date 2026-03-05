
document.addEventListener('DOMContentLoaded', function () {

    const calendarEl = document.getElementById('calendario');

    const calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        locale: 'es',
        selectable: true,
        headerToolbar: {
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek'
        },
        dateClick: function (info) {
            const fecha = info.dateStr;
            const confirmacion = confirm(`¿Deseas agendar una cita para el ${fecha}?`);
            if (confirmacion) {
                alert(`Cita agendada para el ${fecha} (aquí conectas con Django si quieres).`);
                // Aquí podrías hacer un fetch o redirect a un formulario.
            }
        },
        events: [] // Aquí luego cargas las citas desde Django
    });

    calendar.render();
});

function descargarPDF(ejercicioID) {
   window.location.href = `/download_pdf/${ejercicioID} `
}