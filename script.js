document.addEventListener('DOMContentLoaded', () => {

    const deliveryForm = document.getElementById('deliveryForm');
    const showTarifManagerBtn = document.getElementById('showTarifManagerBtn');
    const tarifManagerSection = document.getElementById('tarifManagerSection');

    const displaySenderWilayaSelect = document.getElementById('displaySenderWilaya');
    const tarifsTableBody = document.getElementById('tarifsTableBody');
    
    // Remplissage des listes déroulantes de wilaya
    const wilayaOptionsHTML = document.getElementById('deliveryWilaya').innerHTML;
    displaySenderWilayaSelect.innerHTML = wilayaOptionsHTML;

    const allWilayas = Array.from(document.getElementById('deliveryWilaya').options).map(option => option.value);

    // CHANGEMENT IMPORTANT : Nous n'utilisons plus localStorage. Les tarifs sont initialisés vides et seront chargés depuis le serveur.
    let tarifs = {};

    // NOUVEAU : Fonction asynchrone pour charger les tarifs depuis le backend
    async function loadTarifs() {
        try {
            // Requête GET vers votre backend pour récupérer les tarifs
            const response = await fetch('/api/tarifs');
            if (response.ok) {
                tarifs = await response.json();
                console.log('Tarifs chargés depuis le backend !');
            } else {
                console.error('Erreur lors du chargement des tarifs depuis le backend.');
                alert('Erreur lors du chargement des tarifs. Veuillez vérifier que le serveur est lancé.');
            }
        } catch (error) {
            console.error('Erreur réseau:', error);
            alert('Impossible de se connecter au serveur backend. Assurez-vous qu\'il est en cours d\'exécution.');
        }
    }
    
    // Appel au chargement des tarifs au démarrage de la page
    loadTarifs();

    function renderTarifs(selectedSenderWilaya) {
        tarifsTableBody.innerHTML = '';
        allWilayas.forEach(deliveryWilaya => {
            if (selectedSenderWilaya !== deliveryWilaya) {
                const tr = document.createElement('tr');
                const routeTarif = tarifs[selectedSenderWilaya]?.[deliveryWilaya] || {
                    domicile: { base: '', extra: '' },
                    bureau: { base: '', extra: '' }
                };

                tr.innerHTML = `
                    <td>${deliveryWilaya}</td>
                    <td>
                        <input type="number" class="base-price-domicile" value="${routeTarif.domicile.base}" placeholder="Base (DA)">
                        <input type="number" class="extra-price-domicile" value="${routeTarif.domicile.extra}" placeholder="+/kg">
                    </td>
                    <td>
                        <input type="number" class="base-price-bureau" value="${routeTarif.bureau.base}" placeholder="Base (DA)">
                        <input type="number" class="extra-price-bureau" value="${routeTarif.bureau.extra}" placeholder="+/kg">
                    </td>
                    <td>
                        <button class="save-btn" data-sender="${selectedSenderWilaya}" data-delivery="${deliveryWilaya}">Enregistrer</button>
                    </td>
                `;
                tarifsTableBody.appendChild(tr);
            }
        });
    }

    displaySenderWilayaSelect.addEventListener('change', (event) => {
        renderTarifs(event.target.value);
    });

    function calculateShippingFee(senderWilaya, deliveryWilaya, deliveryType, weight) {
        if (tarifs[senderWilaya] && tarifs[senderWilaya][deliveryWilaya] && tarifs[senderWilaya][deliveryWilaya][deliveryType]) {
            const tarif = tarifs[senderWilaya][deliveryWilaya][deliveryType];
            if (weight <= 1) {
                return parseFloat(tarif.base);
            } else {
                const extraWeight = weight - 1;
                return parseFloat(tarif.base) + (extraWeight * parseFloat(tarif.extra));
            }
        }
        return null;
    }

    const senderWilayaSelect = document.getElementById('senderWilaya');
    const deliveryWilayaSelect = document.getElementById('deliveryWilaya');
    const deliveryTypeSelect = document.getElementById('deliveryType');
    const weightInput = document.getElementById('weight');
    const articlePriceInput = document.getElementById('articlePrice');
    const shippingFeeInput = document.getElementById('shippingFee');
    const recouvrementInput = document.getElementById('recouvrement');

    function updateRecouvrement() {
        const senderWilaya = senderWilayaSelect.value;
        const deliveryWilaya = deliveryWilayaSelect.value;
        const deliveryType = deliveryTypeSelect.value;
        const weight = parseFloat(weightInput.value);
        const articlePrice = parseFloat(articlePriceInput.value);
        
        const shippingFee = calculateShippingFee(senderWilaya, deliveryWilaya, deliveryType, weight);

        if (shippingFee !== null && !isNaN(articlePrice)) {
            shippingFeeInput.value = shippingFee.toFixed(2);
            recouvrementInput.value = (articlePrice + shippingFee).toFixed(2);
        } else {
            shippingFeeInput.value = '';
            recouvrementInput.value = '';
        }
    }

    senderWilayaSelect.addEventListener('change', updateRecouvrement);
    deliveryWilayaSelect.addEventListener('change', updateRecouvrement);
    deliveryTypeSelect.addEventListener('change', updateRecouvrement);
    weightInput.addEventListener('input', updateRecouvrement);
    articlePriceInput.addEventListener('input', updateRecouvrement);

    showTarifManagerBtn.addEventListener('click', async () => {
        const password = prompt("Veuillez entrer le mot de passe pour accéder à la gestion des tarifs :");
        if (password === "amirane") {
            tarifManagerSection.style.display = 'block';
            await loadTarifs(); // Assurez-vous de charger les derniers tarifs du serveur
            renderTarifs(displaySenderWilayaSelect.value);
        } else {
            alert("Mot de passe incorrect.");
        }
    });

    // CHANGEMENT IMPORTANT : La sauvegarde utilise l'API POST
    tarifsTableBody.addEventListener('click', async (event) => {
        if (event.target.classList.contains('save-btn')) {
            const row = event.target.closest('tr');
            const senderWilaya = event.target.dataset.sender;
            const deliveryWilaya = event.target.dataset.delivery;

            const basePriceDomicile = parseFloat(row.querySelector('.base-price-domicile').value);
            const extraPriceDomicile = parseFloat(row.querySelector('.extra-price-domicile').value);
            const basePriceBureau = parseFloat(row.querySelector('.base-price-bureau').value);
            const extraPriceBureau = parseFloat(row.querySelector('.extra-price-bureau').value);

            if (!tarifs[senderWilaya]) {
                tarifs[senderWilaya] = {};
            }

            tarifs[senderWilaya][deliveryWilaya] = {
                domicile: { base: basePriceDomicile, extra: extraPriceDomicile },
                bureau: { base: basePriceBureau, extra: extraPriceBureau }
            };
            
            // Requête POST vers votre backend pour sauvegarder les tarifs
            try {
                const response = await fetch('/api/tarifs', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(tarifs)
                });

                if (response.ok) {
                    alert(`Tarifs pour ${deliveryWilaya} enregistrés avec succès !`);
                } else {
                    alert('Erreur lors de la sauvegarde des tarifs.');
                }
            } catch (error) {
                alert('Erreur de connexion au serveur.');
            }
            
            updateRecouvrement();
        }
    });

    function generateRandomID() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        const length = 20;
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    deliveryForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const now = new Date();
        const dateHeure = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        const dateExpedition = `${now.getDate().toString().padStart(2, '0')}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getFullYear()}`;
        const packageID = generateRandomID(); 
        
        const nomSociete = "AMIRANE EXPRESS";
        const nomLogo = "Amirane";

        const senderName = document.getElementById('senderName').value;
        const senderPhone = document.getElementById('senderPhone').value;
        const senderWilaya = document.getElementById('senderWilaya').value;
        const receiverName = document.getElementById('receiverName').value;
        const receiverPhone = document.getElementById('receiverPhone').value;
        const receiverWilaya = document.getElementById('receiverWilaya').value;
        const description = document.getElementById('description').value;
        const deliveryType = document.getElementById('deliveryType').value;
        const deliveryAddress = document.getElementById('deliveryAddress').value;
        const recouvrement = document.getElementById('recouvrement').value;
        const articlePrice = document.getElementById('articlePrice').value;
        const shippingFee = document.getElementById('shippingFee').value;
        const weight = document.getElementById('weight').value;
        
        const ticketHTML = `
            <div class="delivery-ticket-content">
                <div class="ticket-header">
                    <div class="logo-container">
                        <img src="logo.png" alt="Logo Amirane Express">
                    </div>
                    <div class="header-info">
                        <p>${dateHeure}</p>
                        <p>${nomSociete}</p>
                        <p>${nomLogo}</p>
                    </div>
                </div>

                <div class="section">
                    <p class="section-title">Expéditeur</p>
                    <p><strong>Nom</strong>: ${senderName}</p>
                    <p><strong>Téléphone</strong>: ${senderPhone}</p>
                    <p><strong>Wilaya</strong> : ${senderWilaya}</p>
                </div>
                
                <div class="section">
                    <p class="section-title">Destinataire</p>
                    <p><strong>Nom</strong>: ${receiverName}</p>
                    <p><strong>Numero de téléhone</strong>: ${receiverPhone}</p>
                    <p><strong>Wilaya</strong>: ${receiverWilaya}</p>
                </div>
                
                <div class="id-colis">
                    <span><strong>ID COLIS</strong>: <strong>${packageID}</strong></span>
                </div>

                <div class="section-colis">
                    <div class="ticket-details-left">
                        <p class="text-line"><strong>Description du contenu</strong>: ${description}</p>
                        <p class="text-line"><strong>Type de livraison</strong>: ${deliveryType}</p>
                        <p class="text-line"><strong>Wilaya</strong>: ${receiverWilaya}</p>
                        <p class="text-line"><strong>Adresse de Livraison</strong>: ${deliveryAddress}</p>
                        <p class="text-line"><strong>Poids</strong>:${weight} KG</p>
                        <p class="text-line"><strong>Prix de l'article</strong>: ${articlePrice} DA</p>
                        <p class="text-line"><strong>Frais de livraison</strong>: ${shippingFee} DA</p>
                        <p class="text-line final-price"><strong>Recouvrement total</strong>: ${recouvrement} DA</p>
                        <p class="text-line"><strong>Date de d'expédition</strong>: ${dateExpedition}</p>
                        <p class="text-line assurance"><strong>Assurance</strong>: Utilisez la plateforme pour voir l'état de l'assurance</p>
                    </div>
                    <div class="qr-code-container" id="qrcode-placement"></div> 
                </div>
                
                <p class="declaration" dir="rtl" lang="ar">أنا المرسل، أُصَرِّحُ بأن جميع المعلومات الواردة في قسيمة الشحن صحيحة، وأُؤَكِّد أن الطرد لا يحتوي على أي مواد خطرة أو محظورة وممنوعة قانونياً، وذلك وفقاً لما هو منصوص عليه في الشروط العامة للنقل الخاصة بالبريد السريع amirane express. كما أُقِرُّ بأنني قد قرأت ووافقت على الشروط العامة للنقل الخاصة بالشركة.</p>

                <div class="signature-section">
                    <p class="date-info"><strong>le</strong>: ${dateExpedition}</p>
                    <div class="signature-text">
                        <p>Signature</p>
                        <div class="signature-line"></div>
                    </div>
                </div>
            </div>
        `;

        const deliveryTicketDiv = document.getElementById('deliveryTicket');
        deliveryTicketDiv.innerHTML = ticketHTML;
        deliveryTicketDiv.style.display = 'block';

        new QRCode(document.getElementById("qrcode-placement"), {
            text: packageID,
            width: 70,
            height: 70,
            colorDark : "#33604c", 
            colorLight : "#f8f9fa", 
            correctLevel : QRCode.CorrectLevel.H
        });

        window.print();
    });
});