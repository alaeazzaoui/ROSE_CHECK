/**
 * Relais d'e-mails RoseCheck (Google Apps Script).
 *
 * L'API RoseCheck appelle ce script en HTTPS ; le script envoie l'e-mail depuis le compte Gmail
 * qui l'a déployé. Mise en place : voir docs/DEPLOIEMENT.md, étape 2.
 *
 * Le secret n'est PAS écrit ici : il est rangé dans les propriétés du script
 * (Paramètres du projet > Propriétés du script > RELAY_SECRET), et la même valeur va dans
 * MAIL_RELAY_SECRET côté API.
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty("RELAY_SECRET");
    if (!secret || data.secret !== secret) {
      return reply("error: unauthorized");
    }
    if (!data.to || !data.subject || !data.text) {
      return reply("error: missing fields");
    }
    var options = { name: "RoseCheck" };
    if (data.html) {
      options.htmlBody = data.html;
    }
    GmailApp.sendEmail(data.to, data.subject, data.text, options);
    return reply("ok");
  } catch (err) {
    return reply("error: " + err);
  }
}

function reply(text) {
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.TEXT);
}

/** À lancer une fois à la main depuis l'éditeur : déclenche la demande d'autorisation Gmail. */
function autoriser() {
  GmailApp.getAliases();
}
