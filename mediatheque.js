"use strict";

const API_URL = "/api/livres";
const livresParPage = 4;
let livres = [];
let favoris = JSON.parse(localStorage.getItem("favoris")) || [];
let vueFavoris = false;
let pageActuelle = 0;
let totalPages = 0;
let totalLivres = 0;
let derniereRequete = 0;
let temporisateurRecherche;

const listeLivres = document.getElementById("liste-livres");
const navigationPages = document.getElementById("pagination");
const champRecherche = document.getElementById("recherche");
const champCategorie = document.getElementById("categorie");
const compteur = document.getElementById("compteur");
const boutonVoirFavoris = document.getElementById("voir-favoris");
const boutonVoirTous = document.getElementById("voir-tous");
const boutonModeSombre = document.getElementById("mode-sombre");
const formulaireAjout = document.getElementById("form-ajout-livre");
const etatApi = document.getElementById("etat-api");

if (localStorage.getItem("modeSombre") === "active") {
    document.body.classList.add("sombre");
    boutonModeSombre.textContent = "Désactiver le mode sombre";
}

function sauvegarderFavoris() {
    localStorage.setItem("favoris", JSON.stringify(favoris));
}

function afficherLivres(livresAAfficher) {
    listeLivres.textContent = "";
    compteur.textContent = totalLivres + " livre(s) au total";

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
        disponibilite.textContent = livre.disponible ? "Disponible" : "Non disponible";
        carte.appendChild(disponibilite);

        const boutonFavori = document.createElement("button");
        boutonFavori.classList.add("bouton-favori");
        boutonFavori.type = "button";
        boutonFavori.textContent = favoris.includes(livre.id)
            ? "Retirer des favoris"
            : "Ajouter aux favoris";
        boutonFavori.addEventListener("click", function() {
            if (favoris.includes(livre.id)) {
                favoris = favoris.filter(function(id) {
                    return id !== livre.id;
                });
            } else {
                favoris.push(livre.id);
            }
            sauvegarderFavoris();
            actualiserCatalogue(pageActuelle);
        });
        carte.appendChild(boutonFavori);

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

function afficherNavigation() {
    navigationPages.textContent = "";

    const boutonPrecedent = document.createElement("button");
    boutonPrecedent.type = "button";
    boutonPrecedent.textContent = "Précédent";
    boutonPrecedent.disabled = pageActuelle <= 0;
    boutonPrecedent.addEventListener("click", function() {
        if (pageActuelle > 0) {
            actualiserCatalogue(pageActuelle - 1);
        }
    });

    const indicationPage = document.createElement("span");
    indicationPage.textContent = totalPages === 0
        ? "Page 0 sur 0"
        : "Page " + (pageActuelle + 1) + " sur " + totalPages;

    const boutonSuivant = document.createElement("button");
    boutonSuivant.type = "button";
    boutonSuivant.textContent = "Suivant";
    boutonSuivant.disabled = totalPages === 0 || pageActuelle >= totalPages - 1;
    boutonSuivant.addEventListener("click", function() {
        if (pageActuelle < totalPages - 1) {
            actualiserCatalogue(pageActuelle + 1);
        }
    });

    navigationPages.append(boutonPrecedent, indicationPage, boutonSuivant);
}

async function lireErreurApi(reponse) {
    let probleme;
    try {
        probleme = await reponse.json();
    } catch (erreurLecture) {
        throw new Error("Erreur HTTP " + reponse.status);
    }
    throw new Error(probleme.detail || "Erreur HTTP " + reponse.status);
}

async function chargerLivres(page) {
    const parametres = new URLSearchParams({
        page: String(page),
        size: String(livresParPage),
        sort: "titre"
    });
    const recherche = champRecherche.value.trim();
    const categorie = champCategorie.value;

    if (recherche) {
        parametres.set("recherche", recherche);
    }
    if (categorie) {
        parametres.set("categorie", categorie);
    }
    if (vueFavoris) {
        parametres.set("ids", favoris.join(","));
    }

    const reponse = await fetch(API_URL + "?" + parametres.toString());
    if (!reponse.ok) {
        await lireErreurApi(reponse);
    }
    return reponse.json();
}

function afficherErreurChargement(erreur) {
    listeLivres.textContent = "";
    compteur.textContent = "";
    navigationPages.textContent = "";

    const message = document.createElement("p");
    message.textContent = "Impossible de charger les livres : " + erreur.message;
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.textContent = "Réessayer";
    bouton.addEventListener("click", function() {
        actualiserCatalogue(pageActuelle);
    });
    listeLivres.append(message, bouton);
}

async function actualiserCatalogue(page) {
    const numeroRequete = ++derniereRequete;
    etatApi.textContent = "";
    listeLivres.textContent = "Chargement des livres...";
    navigationPages.textContent = "";

    if (vueFavoris && favoris.length === 0) {
        livres = [];
        pageActuelle = 0;
        totalPages = 0;
        totalLivres = 0;
        afficherLivres(livres);
        afficherNavigation();
        return true;
    }

    try {
        const resultat = await chargerLivres(page);
        if (numeroRequete !== derniereRequete) {
            return false;
        }

        if (resultat.totalPages > 0 && page >= resultat.totalPages) {
            return actualiserCatalogue(resultat.totalPages - 1);
        }

        livres = resultat.contenu;
        pageActuelle = resultat.page;
        totalPages = resultat.totalPages;
        totalLivres = resultat.total;
        afficherLivres(livres);
        afficherNavigation();
        return true;
    } catch (erreur) {
        if (numeroRequete === derniereRequete) {
            etatApi.textContent = "Le serveur API est indisponible ou a renvoyé une erreur.";
            afficherErreurChargement(erreur);
        }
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
        const reponse = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(livre)
        });
        if (!reponse.ok) {
            await lireErreurApi(reponse);
        }
        await reponse.json();
        formulaireAjout.reset();
        champRecherche.value = "";
        champCategorie.value = "";
        vueFavoris = false;
        await actualiserCatalogue(0);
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
        const reponse = await fetch(API_URL + "/" + encodeURIComponent(livre.id), {
            method: "DELETE"
        });
        if (!reponse.ok) {
            await lireErreurApi(reponse);
        }
        favoris = favoris.filter(function(id) {
            return id !== livre.id;
        });
        sauvegarderFavoris();
        const catalogueActualise = await actualiserCatalogue(pageActuelle);
        etatApi.textContent = catalogueActualise
            ? "Livre supprimé."
            : "Livre supprimé, mais le catalogue n'a pas pu être rechargé.";
    } catch (erreur) {
        etatApi.textContent = erreur.message;
    }
}

champRecherche.addEventListener("input", function() {
    clearTimeout(temporisateurRecherche);
    temporisateurRecherche = setTimeout(function() {
        actualiserCatalogue(0);
    }, 250);
});

champCategorie.addEventListener("change", function() {
    actualiserCatalogue(0);
});

boutonVoirFavoris.addEventListener("click", function() {
    vueFavoris = true;
    actualiserCatalogue(0);
});

boutonVoirTous.addEventListener("click", function() {
    vueFavoris = false;
    actualiserCatalogue(0);
});

formulaireAjout.addEventListener("submit", gererAjoutLivre);
actualiserCatalogue(0);

boutonModeSombre.addEventListener("click", function() {
    document.body.classList.toggle("sombre");
    const modeActif = document.body.classList.contains("sombre");
    localStorage.setItem("modeSombre", modeActif ? "active" : "inactif");
    boutonModeSombre.textContent = modeActif
        ? "Désactiver le mode sombre"
        : "Activer le mode sombre";
});
