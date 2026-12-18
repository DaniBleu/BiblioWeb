
"use strict";

const API_URL = "http://localhost:8080/api/livres";
let livres = [];
let livresFiltres = [];
let favoris = JSON.parse(localStorage.getItem("favoris")) || [];
let vueFavoris = false;

let pageActuelle = 1;
const livresParPage = 4;

const listeLivres = document.getElementById("liste-livres");
const champRecherche = document.getElementById("recherche");
const champCategorie = document.getElementById("categorie");
const compteur = document.getElementById("compteur");
const boutonVoirFavoris = document.getElementById("voir-favoris");
const boutonVoirTous = document.getElementById("voir-tous");
const boutonModeSombre = document.getElementById("mode-sombre");
const formulaireAjout = document.getElementById("form-ajout-livre");
const etatApi = document.getElementById("etat-api");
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
    vueFavoris = true;
    pageActuelle = 1;
    filtrerLivres();
}
//affichage des favoris
function afficherTousLesLivres() {
    vueFavoris = false;
    pageActuelle = 1;
    filtrerLivres();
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

        if (livre.categorie) {
            const categorie = document.createElement("p");
            categorie.textContent = "Catégorie : " + livre.categorie;
            carte.appendChild(categorie);
        }

        const annee = document.createElement("p");
        annee.textContent = "Année : " + livre.annee;
        carte.appendChild(annee);

        const disponibilite = document.createElement("p");

        disponibilite.textContent = livre.disponible
            ? "Disponible"
            : "Non disponible";

        carte.appendChild(disponibilite);

        const boutonFavori = document.createElement("button");
        boutonFavori.classList.add("bouton-favori");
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
            filtrerLivres();

        });

        const boutonSupprimer = document.createElement("button");
        boutonSupprimer.classList.add("bouton-supprimer");
        boutonSupprimer.type = "button";
        boutonSupprimer.textContent = "Supprimer";
        boutonSupprimer.addEventListener("click", function() {
            gererSuppressionLivre(livre);
        });
        carte.appendChild(boutonSupprimer);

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
    return Math.max(1, Math.ceil(livresFiltres.length / livresParPage));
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
    const texte = champRecherche.value.toLowerCase();
    const categorieChoisie = champCategorie.value;

    livresFiltres = livres.filter(function(livre) {

        const correspondRecherche =
            livre.titre.toLowerCase().includes(texte) ||
            livre.auteur.toLowerCase().includes(texte);

        const correspondCategorie =
        categorieChoisie === "" ||
        livre.categorie === categorieChoisie;

        const estFavori = !vueFavoris || favoris.includes(livre.id);
        return correspondRecherche && correspondCategorie && estFavori;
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

async function lireErreurApi(reponse) {
    let probleme;
    try {
        probleme = await reponse.json();
    } catch (erreurLecture) {
        throw new Error("Erreur HTTP " + reponse.status);
    }
    throw new Error(probleme.detail || "Erreur HTTP " + reponse.status);
}

async function chargerLivres() {
    const reponse = await fetch(API_URL);
    if (!reponse.ok) {
        await lireErreurApi(reponse);
    }
    return reponse.json();
}

async function ajouterLivre(livre) {
    const reponse = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(livre)
    });
    if (!reponse.ok) {
        await lireErreurApi(reponse);
    }
    return reponse.json();
}

async function supprimerLivre(id) {
    const reponse = await fetch(API_URL + "/" + encodeURIComponent(id), {
        method: "DELETE"
    });
    if (!reponse.ok) {
        await lireErreurApi(reponse);
    }
}

function afficherErreurChargement(erreur) {
    listeLivres.textContent = "";
    const message = document.createElement("p");
    message.textContent = "Impossible de charger les livres : " + erreur.message;
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.textContent = "Réessayer";
    bouton.addEventListener("click", actualiserCatalogue);
    listeLivres.appendChild(message);
    listeLivres.appendChild(bouton);
}

async function actualiserCatalogue() {
    etatApi.textContent = "";
    listeLivres.textContent = "Chargement des livres...";
    try {
        livres = await chargerLivres();
        filtrerLivres();
        return true;
    } catch (erreur) {
        etatApi.textContent = "Le serveur API est indisponible ou a renvoyé une erreur.";
        afficherErreurChargement(erreur);
        return false;
    }
}

async function gererAjoutLivre(evenement) {
    evenement.preventDefault();
    etatApi.textContent = "";
    const formulaire = new FormData(formulaireAjout);
    const livre = {
        titre: formulaire.get("titre").trim(),
        auteur: formulaire.get("auteur").trim(),
        categorie: formulaire.get("categorie"),
        annee: Number(formulaire.get("annee")),
        disponible: true
    };

    try {
        const livreCree = await ajouterLivre(livre);
        livres.push(livreCree);
        formulaireAjout.reset();
        champRecherche.value = "";
        champCategorie.value = "";
        vueFavoris = false;
        pageActuelle = Math.ceil(livres.length / livresParPage);
        filtrerLivres();
        etatApi.textContent = "Livre ajouté avec succès.";
    } catch (erreur) {
        etatApi.textContent = erreur.message;
    }
}

async function gererSuppressionLivre(livre) {
    if (!window.confirm("Supprimer le livre « " + livre.titre + " » ?")) {
        return;
    }

    etatApi.textContent = "";
    try {
        await supprimerLivre(livre.id);
        favoris = favoris.filter(function(id) {
            return id !== livre.id;
        });
        sauvegarderFavoris();
        const catalogueActualise = await actualiserCatalogue();
        etatApi.textContent = catalogueActualise
            ? "Livre supprimé."
            : "Livre supprimé, mais le catalogue n'a pas pu être rechargé.";
    } catch (erreur) {
        etatApi.textContent = erreur.message;
    }
}

formulaireAjout.addEventListener("submit", gererAjoutLivre);

// Affichage initial de tous les livres
actualiserCatalogue();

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
