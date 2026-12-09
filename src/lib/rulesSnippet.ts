export const FIRESTORE_SECURITY_RULES = `rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // 1. Global Safety Net (Default Deny)
    match /{document=**} {
      allow read, write: if false;
    }

    // 2. Hardened Global Primitives
    function isValidId(id, maxLen) {
      return id is string && id.size() >= 1 && id.size() <= maxLen && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isVerifiedEmail() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }

    function isBootstrappedAdmin() {
      return isVerifiedEmail() && request.auth.token.email == 'ops247.impro@gmail.com';
    }

    function isAdmin() {
      return isBootstrappedAdmin() || (
        isVerifiedEmail() &&
        exists(/databases/$(database)/documents/admins/$(request.auth.uid))
      );
    }

    // 3. Validation Blueprints
    function isValidCategory(data) {
      return data.keys().hasAll([
        'name', 'slug', 'description', 'iconUrl', 'sortOrder', 'isVisible', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      data.keys().hasOnly([
        'name', 'slug', 'description', 'iconUrl', 'sortOrder', 'isVisible', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      data.name is string && data.name.size() >= 1 && data.name.size() <= 60 &&
      data.slug is string && data.slug.size() >= 1 && data.slug.size() <= 60 && data.slug.matches('^[a-z0-9\\\\-]+$') &&
      data.description is string && data.description.size() <= 200 &&
      data.iconUrl is string && data.iconUrl.size() <= 1024 && data.iconUrl.matches('^(https://.*)?$') &&
      data.sortOrder is int && data.sortOrder >= 0 && data.sortOrder <= 9999 &&
      data.isVisible is bool &&
      data.createdAt is timestamp &&
      data.updatedAt is timestamp &&
      data.updatedBy is string && data.updatedBy.size() >= 1 && data.updatedBy.size() <= 128 &&
      data.updatedBy == request.auth.uid;
    }

    function isValidLinkItem(data) {
      return data.keys().hasAll([
        'categoryId', 'title', 'url', 'description', 'iconUrl', 'photoKeyword',
        'sortOrder', 'isFeatured', 'isActive', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      data.keys().hasOnly([
        'categoryId', 'title', 'url', 'description', 'iconUrl', 'photoKeyword',
        'sortOrder', 'isFeatured', 'isActive', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      isValidId(data.categoryId, 64) &&
      data.title is string && data.title.size() >= 1 && data.title.size() <= 80 &&
      data.url is string && data.url.size() >= 8 && data.url.size() <= 1024 && data.url.matches('^https?://.+') &&
      data.description is string && data.description.size() <= 240 &&
      data.iconUrl is string && data.iconUrl.size() <= 1024 && data.iconUrl.matches('^(https://.*)?$') &&
      data.photoKeyword is string && data.photoKeyword.size() <= 80 &&
      data.sortOrder is int && data.sortOrder >= 0 && data.sortOrder <= 9999 &&
      data.isFeatured is bool &&
      data.isActive is bool &&
      data.createdAt is timestamp &&
      data.updatedAt is timestamp &&
      data.updatedBy is string && data.updatedBy.size() >= 1 && data.updatedBy.size() <= 128 &&
      data.updatedBy == request.auth.uid;
    }

    function isValidPhotoAsset(data) {
      return data.keys().hasAll([
        'label', 'keyword', 'imageUrl', 'sourceAlbumUrl', 'sortOrder', 'isActive', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      data.keys().hasOnly([
        'label', 'keyword', 'imageUrl', 'sourceAlbumUrl', 'sortOrder', 'isActive', 'createdAt', 'updatedAt', 'updatedBy'
      ]) &&
      data.label is string && data.label.size() >= 1 && data.label.size() <= 80 &&
      data.keyword is string && data.keyword.size() >= 1 && data.keyword.size() <= 60 && data.keyword.matches('^[a-z0-9_\\\\-]+$') &&
      data.imageUrl is string && data.imageUrl.size() >= 10 && data.imageUrl.size() <= 1024 && data.imageUrl.matches('^https://.+') &&
      data.sourceAlbumUrl is string && data.sourceAlbumUrl.size() <= 1024 && data.sourceAlbumUrl.matches('^(https://.*)?$') &&
      data.sortOrder is int && data.sortOrder >= 0 && data.sortOrder <= 9999 &&
      data.isActive is bool &&
      data.createdAt is timestamp &&
      data.updatedAt is timestamp &&
      data.updatedBy is string && data.updatedBy.size() >= 1 && data.updatedBy.size() <= 128 &&
      data.updatedBy == request.auth.uid;
    }

    function isValidSiteConfig(data) {
      return data.keys().hasAll([
        'siteTitle', 'siteSubtitle', 'logoUrl', 'googlePhotosAlbumUrl', 'seeded', 'updatedAt', 'updatedBy'
      ]) &&
      data.keys().hasOnly([
        'siteTitle', 'siteSubtitle', 'logoUrl', 'googlePhotosAlbumUrl', 'seeded', 'updatedAt', 'updatedBy'
      ]) &&
      data.siteTitle is string && data.siteTitle.size() >= 1 && data.siteTitle.size() <= 80 &&
      data.siteSubtitle is string && data.siteSubtitle.size() <= 160 &&
      data.logoUrl is string && data.logoUrl.size() <= 1024 && data.logoUrl.matches('^(https://.*)?$') &&
      data.googlePhotosAlbumUrl is string && data.googlePhotosAlbumUrl.size() <= 1024 && data.googlePhotosAlbumUrl.matches('^(https://.*)?$') &&
      data.seeded is bool &&
      data.updatedAt is timestamp &&
      data.updatedBy is string && data.updatedBy.size() >= 1 && data.updatedBy.size() <= 128 &&
      data.updatedBy == request.auth.uid;
    }

    function isValidAdminRecord(data) {
      return data.keys().hasAll(['role', 'note', 'createdAt', 'createdBy']) &&
      data.keys().hasOnly(['role', 'note', 'createdAt', 'createdBy']) &&
      data.role == 'admin' &&
      data.note is string && data.note.size() <= 120 &&
      data.createdAt is timestamp &&
      data.createdBy is string && data.createdBy.size() >= 1 && data.createdBy.size() <= 128 &&
      data.createdBy == request.auth.uid;
    }

    // 4. Collection Rules
    match /categories/{categoryId} {
      allow get: if isValidId(categoryId, 64) && (existing().isVisible == true || isAdmin());
      allow list: if resource.data.isVisible == true || isAdmin();

      allow create: if isSignedIn() &&
        isValidId(categoryId, 64) &&
        isValidCategory(incoming()) &&
        incoming().createdAt == request.time &&
        incoming().updatedAt == request.time &&
        isAdmin();

      allow update: if isSignedIn() &&
        isValidId(categoryId, 64) &&
        isValidCategory(incoming()) &&
        incoming().createdAt == existing().createdAt &&
        incoming().updatedAt == request.time &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'name', 'slug', 'description', 'iconUrl', 'sortOrder', 'isVisible', 'updatedAt', 'updatedBy'
        ]) &&
        isAdmin();

      allow delete: if isSignedIn() && isValidId(categoryId, 64) && isAdmin();
    }

    match /links/{linkId} {
      allow get: if isValidId(linkId, 128) && (existing().isActive == true || isAdmin());
      allow list: if resource.data.isActive == true || isAdmin();

      allow create: if isSignedIn() &&
        isValidId(linkId, 128) &&
        isValidLinkItem(incoming()) &&
        incoming().createdAt == request.time &&
        incoming().updatedAt == request.time &&
        isAdmin() &&
        existsAfter(/databases/$(database)/documents/categories/$(incoming().categoryId));

      allow update: if isSignedIn() &&
        isValidId(linkId, 128) &&
        isValidLinkItem(incoming()) &&
        incoming().createdAt == existing().createdAt &&
        incoming().updatedAt == request.time &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'categoryId', 'title', 'url', 'description', 'iconUrl', 'photoKeyword',
          'sortOrder', 'isFeatured', 'isActive', 'updatedAt', 'updatedBy'
        ]) &&
        isAdmin() &&
        exists(/databases/$(database)/documents/categories/$(incoming().categoryId));

      allow delete: if isSignedIn() && isValidId(linkId, 128) && isAdmin();
    }

    match /photoAssets/{assetId} {
      allow get: if isValidId(assetId, 128) && (existing().isActive == true || isAdmin());
      allow list: if resource.data.isActive == true || isAdmin();

      allow create: if isSignedIn() &&
        isValidId(assetId, 128) &&
        isValidPhotoAsset(incoming()) &&
        incoming().createdAt == request.time &&
        incoming().updatedAt == request.time &&
        isAdmin();

      allow update: if isSignedIn() &&
        isValidId(assetId, 128) &&
        isValidPhotoAsset(incoming()) &&
        incoming().createdAt == existing().createdAt &&
        incoming().updatedAt == request.time &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'label', 'keyword', 'imageUrl', 'sourceAlbumUrl', 'sortOrder', 'isActive', 'updatedAt', 'updatedBy'
        ]) &&
        isAdmin();

      allow delete: if isSignedIn() && isValidId(assetId, 128) && isAdmin();
    }

    match /siteConfig/{configId} {
      allow get: if configId == 'main';
      allow list: if isAdmin();

      allow create: if isSignedIn() &&
        configId == 'main' &&
        isValidSiteConfig(incoming()) &&
        incoming().updatedAt == request.time &&
        isAdmin();

      allow update: if isSignedIn() &&
        configId == 'main' &&
        isValidSiteConfig(incoming()) &&
        incoming().updatedAt == request.time &&
        incoming().diff(existing()).affectedKeys().hasOnly([
          'siteTitle', 'siteSubtitle', 'logoUrl', 'googlePhotosAlbumUrl', 'seeded', 'updatedAt', 'updatedBy'
        ]) &&
        isAdmin();

      allow delete: if false;
    }

    match /admins/{adminUid} {
      allow get: if isSignedIn() && isValidId(adminUid, 128) && isAdmin();
      allow list: if isSignedIn() && isAdmin();

      allow create: if isSignedIn() &&
        isValidId(adminUid, 128) &&
        isValidAdminRecord(incoming()) &&
        incoming().createdAt == request.time &&
        isAdmin();

      allow update: if false;
      allow delete: if isSignedIn() && isValidId(adminUid, 128) && isAdmin() && adminUid != request.auth.uid;
    }
  }
}`;
