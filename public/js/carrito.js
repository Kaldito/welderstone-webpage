// Carrito sin recargas: intercepta los formularios de agregar/ajustar
// (tienda, detalle de producto, relacionados y página del carrito) y habla
// con el servidor por fetch. Si JavaScript no carga, los formularios siguen
// funcionando con la redirección clásica del servidor.
(function () {
    'use strict';

    var formatoDinero = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    function esFormCarrito(form) {
        var action = form.getAttribute('action') || '';
        return (
            action === '/products-cart' ||
            action === '/products-cart2' ||
            action.indexOf('/products-cart/') === 0
        );
    }

    function actualizarGlobo(lineas) {
        var globo = document.getElementById('nav-carrito-globo');
        if (globo) globo.style.display = lineas > 0 ? '' : 'none';
    }

    function marcarAgregado(form) {
        var estado = form.querySelector('.js-estado-carrito');
        if (estado) estado.textContent = 'Agregado';
    }

    // Solo aplica en la página del carrito: refresca cantidad, subtotal y
    // total del renglón afectado; si el renglón se borró, lo quita de la
    // tabla, y si el carrito quedó vacío muestra el aviso sin recargar.
    function actualizarRenglon(form, datos) {
        var renglon = form.closest('tr[data-id-producto]');
        if (!renglon) return;

        if (typeof datos.amount === 'number' && datos.amount > 0) {
            var celdaCantidad = renglon.querySelector('.js-cantidad');
            var celdaSubtotal = renglon.querySelector('.js-subtotal');
            if (celdaCantidad) celdaCantidad.textContent = datos.amount;
            if (celdaSubtotal) {
                celdaSubtotal.textContent =
                    '$' + formatoDinero.format(datos.subtotal || 0);
            }
        } else {
            renglon.parentNode.removeChild(renglon);
        }

        var total = document.getElementById('js-total-carrito');
        if (total) total.textContent = '$' + formatoDinero.format(datos.total || 0);

        if (!datos.lineas) {
            var conProductos = document.getElementById('carrito-con-productos');
            var vacio = document.getElementById('carrito-vacio');
            if (conProductos) conProductos.style.display = 'none';
            if (vacio) vacio.style.display = '';
        }
    }

    function enviar(form) {
        // Un envío a la vez por formulario: evita el doble clic que antes
        // disparaba dos POST simultáneos.
        if (form.dataset.enviando === '1') return;
        form.dataset.enviando = '1';
        var botones = form.querySelectorAll('button');
        botones.forEach(function (boton) {
            boton.disabled = true;
        });

        fetch(form.getAttribute('action'), {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams(new FormData(form)).toString(),
        })
            .then(function (respuesta) {
                if (respuesta.status === 401) {
                    window.location.href = '/login/welderstone';
                    return null;
                }
                return respuesta
                    .json()
                    .catch(function () {
                        return null;
                    })
                    .then(function (datos) {
                        if (!respuesta.ok || !datos || !datos.ok) {
                            throw new Error(
                                (datos && datos.error) || 'Error del servidor'
                            );
                        }
                        return datos;
                    });
            })
            .then(function (datos) {
                if (!datos) return;
                actualizarGlobo(datos.lineas);
                if (datos.enCarrito) marcarAgregado(form);
                actualizarRenglon(form, datos);
            })
            .catch(function (error) {
                console.error('Carrito:', error);
                alert('No se pudo actualizar el carrito. Intenta de nuevo.');
            })
            .then(function () {
                delete form.dataset.enviando;
                botones.forEach(function (boton) {
                    boton.disabled = false;
                });
            });
    }

    document.addEventListener('submit', function (evento) {
        var form = evento.target;
        if (!(form instanceof HTMLFormElement) || !esFormCarrito(form)) return;
        evento.preventDefault();
        enviar(form);
    });

    // En "productos relacionados" el formulario vive dentro de un <a>: sin
    // esto, el clic en el botón también navegaría a la página del producto.
    document.addEventListener('click', function (evento) {
        var origen = evento.target;
        if (!(origen instanceof Element)) return;
        var boton = origen.closest('form button');
        if (!boton || boton.type === 'button') return;
        var form = boton.closest('form');
        if (!form || !esFormCarrito(form)) return;
        if (boton.closest('a')) {
            evento.preventDefault();
            evento.stopPropagation();
            enviar(form);
        }
    });
})();
