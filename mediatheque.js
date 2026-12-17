
"use strict";

let livres = [];
let livresFiltres = [];
let favoris = JSON.parse(localStorage.getItem("favoris")) || [];

let pageActuelle = 1;
const livresParPage = 4;

const listeLivres = document.getElementById("liste-livres");
const champRecherche = document.getElementById("recherche");
const champCategorie = document.getElementById("categorie");
const compteur = document.getElementById("compteur");
const boutonVoirFavoris = document.getElementById("voir-favoris");
const boutonVoirTous = document.getElementById("voir-tous");
const boutonModeSombre = document.getElementById("mode-sombre");
let modeSombre = localStorage.getItem("modeSombre");

if (modeSombre === "active") {
    document.body.classList.add("sombre");
}
if (modeSombre === "active") {
    boutonModeSombre.textContent = "Désactiver le mode sombre";
}

//enregistrement des favoris
function sauvegarderFavoris() {
    localStorage.setItem("favoris", JSON.stringify(favoris));
}

//affichage de favoris
function afficherFavoris() {

    livresFiltres = livres.filter(function(livre) {
        return favoris.includes(livre.id);
    });

    pageActuelle = 1;
    afficherPage();

}
//affichage des favoris
function afficherTousLesLivres() {

    livresFiltres = livres;

    pageActuelle = 1;

    afficherPage();

}
// Fonction d'affichage des livres
function afficherLivres(livresAAfficher) {

    listeLivres.textContent = "";

    compteur.textContent =
        livresAAfficher.length + " livre(s) affiché(s)";

    if (livresAAfficher.length === 0) {
        const message = document.createElement("p");
        message.textContent = "Aucun livre trouvé.";
        listeLivres.appendChild(message);
        return;
    }

    livresAAfficher.forEach(function(livre) {

        const carte = document.createElement("article");
        carte.classList.add("livre");

        const titre = document.createElement("h3");
        titre.textContent = livre.titre;
        carte.appendChild(titre);

        const auteur = document.createElement("p");
        auteur.textContent = "Auteur : " + livre.auteur;
        carte.appendChild(auteur);

        const categorie = document.createElement("p");
        categorie.textContent = "Catégorie : " + livre.categorie;
        carte.appendChild(categorie);

        const annee = document.createElement("p");
        annee.textContent = "Année : " + livre.annee;
        carte.appendChild(annee);

        const disponibilite = document.createElement("p");

        disponibilite.textContent = livre.disponible
            ? "Disponible"
            : "Non disponible";

        carte.appendChild(disponibilite);

        const boutonFavori = document.createElement("button");
        if (favoris.includes(livre.id)) {
            boutonFavori.textContent = "Retirer des favoris";
        } else {
            boutonFavori.textContent = "Ajouter aux favoris";
        }

        carte.appendChild(boutonFavori);

        boutonFavori.addEventListener("click", function() {

            if (favoris.includes(livre.id)) {

                favoris = favoris.filter(function(id) {
                    return id !== livre.id;
                });

            } else {

                favoris.push(livre.id);

            }

            sauvegarderFavoris();
            afficherPage();

        });

        listeLivres.appendChild(carte);
    });
}
//affichage de pagination
function afficherPage() {

    const debut = (pageActuelle - 1) * livresParPage;
    const fin = debut + livresParPage;

    const livresDeLaPage = livresFiltres.slice(debut, fin);

    afficherLivres(livresDeLaPage);
    afficherNavigation();
}

function calculerNombrePages() {
    return Math.ceil(livresFiltres.length / livresParPage);
}

function afficherNavigation() {

    const pagination = document.createElement("div");
    pagination.classList.add("pagination");

    const boutonPrecedent = document.createElement("button");

    boutonPrecedent.textContent = "Précédent";

    boutonPrecedent.disabled = pageActuelle === 1;

    boutonPrecedent.addEventListener("click", function() {

        if (pageActuelle > 1) {
            pageActuelle--;
            afficherPage();
        }

    });
    const boutonSuivant = document.createElement("button");

    boutonSuivant.textContent = "Suivant";

    boutonSuivant.disabled =
        pageActuelle === calculerNombrePages();

    boutonSuivant.addEventListener("click", function() {

        if (pageActuelle < calculerNombrePages()) {
            pageActuelle++;
            afficherPage();
        }

    });

    pagination.appendChild(boutonPrecedent);
pagination.appendChild(boutonSuivant);

listeLivres.appendChild(pagination);

}

// Fonction de recherche et de filtrage
function filtrerLivres() {

    const anciensBoutons = listeLivres.querySelectorAll("button");

    anciensBoutons.forEach(function(bouton) {
        bouton.remove();
    });

    const texte = champRecherche.value.toLowerCase();
    const categorieChoisie = champCategorie.value;

    livresFiltres = livres.filter(function(livre) {

        const correspondRecherche =
            livre.titre.toLowerCase().includes(texte) ||
            livre.auteur.toLowerCase().includes(texte);

        const correspondCategorie =
        categorieChoisie === "" ||
        livre.categorie === categorieChoisie;

        return correspondRecherche && correspondCategorie;
    });

    pageActuelle = 1;
    afficherPage();
}

// Détection de la saisie dans le champ de recherche
champRecherche.addEventListener("input", function() {
    filtrerLivres();
});

// Détection du changement de catégorie
champCategorie.addEventListener("change", function() {
    filtrerLivres();
});

// Détection du clic sur le bouton des favoris
boutonVoirFavoris.addEventListener("click", function() {
    afficherFavoris();
});

//detection du bouton afficher les favoris
boutonVoirTous.addEventListener("click", function() {
    afficherTousLesLivres();
});

async function chargerLivres() {

    listeLivres.textContent = "Chargement des livres...";

    try {
        const reponse = await fetch("http://localhost:8080/api/livres");

        if (!reponse.ok) {
            throw new Error("Erreur HTTP : " + reponse.status);
        }

        livres = await reponse.json();
        livresFiltres = livres;

        afficherPage();

    }  catch (erreur) {

    listeLivres.textContent = "";

    const message = document.createElement("p");
    message.textContent =
        "Impossible de charger les livres. Veuillez réessayer.";

    const bouton = document.createElement("button");
    bouton.textContent = "Réessayer";

    bouton.addEventListener("click", function() {
        chargerLivres();
    });

    listeLivres.appendChild(message);
    listeLivres.appendChild(bouton);

    console.log("Erreur lors du chargement des livres :", erreur);
}
}

// Affichage initial de tous les livres
chargerLivres();

//Gestion du mode sombre
boutonModeSombre.addEventListener("click", function() {

    document.body.classList.toggle("sombre");

    if (document.body.classList.contains("sombre")) {
        localStorage.setItem("modeSombre", "active");
    } else {
        localStorage.setItem("modeSombre", "inactif");
    }
    if (document.body.classList.contains("sombre")) {

        localStorage.setItem("modeSombre", "active");
        boutonModeSombre.textContent = "Désactiver le mode sombre";

    } else {

        localStorage.setItem("modeSombre", "inactif");
        boutonModeSombre.textContent = "Activer le mode sombre";

    }

});
