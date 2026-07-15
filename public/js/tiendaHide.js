const buttons = document.getElementsByClassName('edit');

for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const btn_id = btn.id;
    btn.addEventListener('click', function () {
        const h_div = document.querySelector('.' + btn_id);
        const hidden = h_div.hidden;
        const inputs = h_div.getElementsByTagName('input');
        console.log(btn_id);
        if (hidden) {
            for (let j = 0; j < inputs.length; j++) {
                const inp = inputs[j];
                inp.removeAttribute('disabled');
            }

            h_div.removeAttribute('hidden');
        } else {
            let status = true;

            for (let j = 0; j < inputs.length - 1; j++) {
                const inp = inputs[j];
                if (inp.value != '') {
                    status = false;
                    break;
                }
            }

            if (status) {
                for (let j = 0; j < inputs.length; j++) {
                    const inp = inputs[j];

                    inp.setAttribute('disabled', 'disabled');
                }

                h_div.setAttribute('hidden', 'hidden');
            }
        }
    });
}
