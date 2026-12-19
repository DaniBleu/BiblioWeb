"use strict";

const API_URL = "/api/livres";
const AUTH_URL = "/api/auth";
const CLE_JETON = "biblioweb.jeton";
const livresParPage = 4;
let livres = [];
let vueFavoris = false;
let pageActuelle = 0;
let totalPages = 0;
let totalLivres = 0;
let derniereRequete = 0;
let temporisateurRecherche;
let jetonEnMemoire = null;
let identiteCourante = null;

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
const formulaireConnexion = document.getElementById("form-connexion");
const identiteConnectee = document.getElementById("identite-connectee");
const texteIdentite = document.getElementById("texte-identite");
const etatAuthentification = document.getElementById("etat-authentification");
const boutonDeconnexion = document.getElementById("deconnexion");

function signalerErreurStockage() {
    const message = "Le stockage local est indisponible : la session ne sera pas conservée après fermeture.";
    etatAuthentification.textContent = message;
}

function lireStockage(cle) {
    try {
        return localStorage.getItem(cle);
    } catch (erreur) {
        signalerErreurStockage();
        return null;
    }
}

function ecrireStockage(cle, valeur) {
    try {
        localStorage.setItem(cle, valeur);
        return true;
    } catch (erreur) {
        signalerErreurStockage();
        return false;
    }
}

function supprimerStockage(cle) {
    try {
        localStorage.removeItem(cle);
    } catch (erreur) {
        signalerErreurStockage();
    }
}

function chargerFavoris() {
    const valeur = lireStockage("favoris");
    if (!valeur) {
        return [];
    }
    try {
        const resultat = JSON.parse(valeur);
        return Array.isArray(resultat) ? resultat : [];
    } catch (erreur) {
        etatApi.textContent = "Les favoris enregistrés sont illisibles.";
        return [];
    }
}

let favoris = chargerFavoris();

if (lireStockage("modeSombre") === "active") {
    document.body.classList.add("sombre");
    boutonModeSombre.textContent = "Désactiver le mode sombre";
}

function sauvegarderFavoris() {
    ecrireStockage("favoris", JSON.stringify(favoris));
}

function lireJeton() {
    return lireStockage(CLE_JETON) || jetonEnMemoire;
}

function decoderCharge(jeton) {
    const segment = jeton.split(".")[1];
    if (!segment) {
        throw new Error("Jeton mal formé");
    }
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const rempli = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const octets = atob(rempli);
    const encodeUri = Array.from(octets, caractere =>
        "%" + caractere.charCodeAt(0).toString(16).padStart(2, "0")
    ).join("");
    return JSON.parse(decodeURIComponent(encodeUri));
}

function stockerJeton(jeton) {
    jetonEnMemoire = jeton;
    return ecrireStockage(CLE_JETON, jeton);
}

function effacerJeton() {
    jetonEnMemoire = null;
    supprimerStockage(CLE_JETON);
    identiteCourante = null;
    formulaireConnexion.hidden = false;
    identiteConnectee.hidden = true;
    formulaireAjout.hidden = true;
}

function estAdministrateur() {
    return Boolean(identiteCourante && identiteCourante.roles.includes("ADMIN"));
}

function actualiserIdentite() {
    const jeton = lireJeton();
    if (!jeton) {
        identiteCourante = null;
        formulaireConnexion.hidden = false;
        identiteConnectee.hidden = true;
        formulaireAjout.hidden = true;
        return;
    }

    try {
        const charge = decoderCharge(jeton);
        if (typeof charge.exp !== "number" || charge.exp * 1000 <= Date.now()) {
            deconnecter("Session expirée, reconnectez-vous.", false);
            return;
        }
        identiteCourante = {
            email: charge.sub,
            roles: Array.isArray(charge.roles) ? charge.roles : []
        };
        texteIdentite.textContent = identiteCourante.email + " — " + identiteCourante.roles.join(", ");
        formulaireConnexion.hidden = true;
        identiteConnectee.hidden = false;
        formulaireAjout.hidden = !estAdministrateur();
    } catch (erreur) {
        deconnecter("Session invalide, reconnectez-vous.", false);
    }
}

function deconnecter(message, recharger = true) {
    effacerJeton();
    etatAuthentification.textContent = message;
    if (recharger) {
        void actualiserCatalogue(0);
    }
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

        if (estAdministrateur()) {
            const boutonSupprimer = document.createElement("button");
            boutonSupprimer.classList.add("bouton-supprimer");
            boutonSupprimer.type = "button";
            boutonSupprimer.textContent = "Supprimer";
            boutonSupprimer.addEventListener("click", function() {
                gererSuppressionLivre(livre);
            });
            carte.appendChild(boutonSupprimer);
        }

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
    try {
        const probleme = await reponse.json();
        return probleme.detail || "Erreur HTTP " + reponse.status;
    } catch (erreurLecture) {
        return "Erreur HTTP " + reponse.status;
    }
}

async function appelerApi(url, options = {}) {
    const { sansJeton = false, ...optionsFetch } = options;
    const entetes = new Headers(optionsFetch.headers || {});
    const jeton = sansJeton ? null : lireJeton();

    if (jeton) {
        let charge;
        try {
            charge = decoderCharge(jeton);
        } catch (erreur) {
            deconnecter("Session invalide, reconnectez-vous.");
            throw new Error("Session invalide, reconnectez-vous.");
        }
        if (typeof charge.exp !== "number" || charge.exp * 1000 <= Date.now()) {
            deconnecter("Session expirée, reconnectez-vous.");
            throw new Error("Session expirée, reconnectez-vous.");
        }
        entetes.set("Authorization", "Bearer " + jeton);
    }

    const reponse = await fetch(url, { ...optionsFetch, headers: entetes });
    if (reponse.status === 401 && !sansJeton) {
        deconnecter("Session expirée, reconnectez-vous.");
        throw new Error("Session expirée, reconnectez-vous.");
    }
    if (reponse.status === 403) {
        throw new Error("Accès refusé : droits insuffisants.");
    }
    if (!reponse.ok) {
        throw new Error(await lireErreurApi(reponse));
    }
    return reponse;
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

    const reponse = await appelerApi(API_URL + "?" + parametres.toString());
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
        const reponse = await appelerApi(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(livre)
        });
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
        await appelerApi(API_URL + "/" + encodeURIComponent(livre.id), {
            method: "DELETE"
        });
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

formulaireConnexion.addEventListener("submit", async function(evenement) {
    evenement.preventDefault();
    etatAuthentification.textContent = "";
    const donnees = new FormData(formulaireConnexion);

    try {
        const reponse = await appelerApi(AUTH_URL + "/connexion", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: donnees.get("email"),
                motDePasse: donnees.get("motDePasse")
            }),
            sansJeton: true
        });
        const resultat = await reponse.json();
        if (typeof resultat.token !== "string" || resultat.type !== "Bearer") {
            throw new Error("La réponse de connexion est invalide.");
        }
        const conserve = stockerJeton(resultat.token);
        actualiserIdentite();
        if (!identiteCourante) {
            return;
        }
        etatAuthentification.textContent = conserve
            ? "Connexion réussie."
            : "Connexion active jusqu'à la fermeture de cette page.";
        formulaireConnexion.reset();
        await actualiserCatalogue(0);
    } catch (erreur) {
        etatAuthentification.textContent = erreur.message;
    }
});

boutonDeconnexion.addEventListener("click", function() {
    deconnecter("Vous êtes déconnecté.");
});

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
actualiserIdentite();
actualiserCatalogue(0);

boutonModeSombre.addEventListener("click", function() {
    document.body.classList.toggle("sombre");
    const modeActif = document.body.classList.contains("sombre");
    ecrireStockage("modeSombre", modeActif ? "active" : "inactif");
    boutonModeSombre.textContent = modeActif
        ? "Désactiver le mode sombre"
        : "Activer le mode sombre";
});
