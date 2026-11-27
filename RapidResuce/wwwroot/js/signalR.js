let map;
let markers = {};

let mapUser;
let markersUser = {};

function osmTileLayer() {
    return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
    });
}

function markerIcon(url, size) {
    return L.icon({
        iconUrl: url,
        iconSize: [size, size],
        iconAnchor: [size / 2, size]
    });
}

function createAdminMap(center, zoom) {
    var el = document.getElementById('map');
    if (!el || !window.L || map) {
        return;
    }
    map = L.map(el).setView([center.lat, center.lng], zoom);
    osmTileLayer().addTo(map);
}

function initMap() {
    var fallback = { lat: 24.8607, lng: 67.0011 };
    if (!document.getElementById('map')) {
        return;
    }
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;
            createAdminMap({ lat: userLat, lng: userLng }, 11);
            const userId = "55";
            markers[userId] = L.marker([userLat, userLng], {
                title: "Your Location",
                icon: markerIcon('https://maps.google.com/mapfiles/kml/shapes/man.png', 40)
            }).addTo(map);
        }, () => {
            createAdminMap(fallback, 11);
        });
    } else {
        createAdminMap(fallback, 11);
    }
}

function updateMap(userId, vehicalNumber, latitude, longitude) {
    if (!map) {
        createAdminMap({ lat: latitude, lng: longitude }, 11);
    }
    if (!map) {
        return;
    }
    if (markers[userId]) {
        markers[userId].setLatLng([latitude, longitude]);
    } else {
        markers[userId] = L.marker([latitude, longitude], {
            title: vehicalNumber.toString(),
            icon: markerIcon('https://img.icons8.com/ios-filled/50/000000/ambulance.png', 30)
        }).addTo(map);
    }
}

function createUserMap(center) {
    var el = document.getElementById('mapUser');
    if (!el || !window.L) {
        return;
    }
    if (mapUser) {
        mapUser.setView([center.lat, center.lng], 13);
        return;
    }
    mapUser = L.map(el).setView([center.lat, center.lng], 13);
    osmTileLayer().addTo(mapUser);
}

function initUserMap() {
    if (!document.getElementById('mapUser')) {
        return;
    }
    var fallback = { lat: 24.8607, lng: 67.0011 };
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;
            createUserMap({ lat: userLat, lng: userLng });
            markersUser["user"] = L.marker([userLat, userLng], {
                title: "Your Location",
                icon: markerIcon('https://maps.google.com/mapfiles/kml/shapes/man.png', 40)
            }).addTo(mapUser);
        }, () => {
            createUserMap(fallback);
        });
    } else {
        createUserMap(fallback);
    }
}

function estimateEta(origin, destination) {
    var R = 6371;
    var dLat = (destination.lat - origin.lat) * Math.PI / 180;
    var dLon = (destination.lng - origin.lng) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(origin.lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var km = R * c;
    var minutes = Math.max(1, Math.round((km / 35) * 60));
    var distanceText = km < 1 ? Math.round(km * 1000) + " m" : km.toFixed(1) + " km";
    var timeText = minutes < 60 ? minutes + " mins" : Math.floor(minutes / 60) + " hr " + (minutes % 60) + " mins";
    return { distanceText: distanceText, timeText: timeText };
}

function setEtaText(distanceText, timeText) {
    var timeEl = document.getElementById('estTime');
    var disEl = document.getElementById('estDis');
    if (timeEl) timeEl.textContent = timeText;
    if (disEl) disEl.textContent = distanceText;
}

function updateMapUser(userId, vehicalNumber, latitude, longitude) {
    if (!mapUser) {
        createUserMap({ lat: latitude, lng: longitude });
    }
    if (!mapUser) {
        return;
    }

    if (markersUser[userId]) {
        markersUser[userId].setLatLng([latitude, longitude]);
    } else {
        markersUser[userId] = L.marker([latitude, longitude], {
            title: (vehicalNumber || "Ambulance").toString(),
            icon: markerIcon('https://img.icons8.com/ios-filled/50/000000/ambulance.png', 30)
        }).addTo(mapUser);
    }

    const destination = { lat: latitude, lng: longitude };
    mapUser.setView([destination.lat, destination.lng]);

    function applyEta(origin) {
        var estimated = estimateEta(origin, destination);
        setEtaText(estimated.distanceText, estimated.timeText);
    }

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (position) {
            applyEta({
                lat: position.coords.latitude,
                lng: position.coords.longitude
            });
        }, function () {
            var center = mapUser.getCenter();
            applyEta(center ? { lat: center.lat, lng: center.lng } : destination);
        });
    } else {
        applyEta(destination);
    }
}

function refreshTrackingMap() {
    var mapEl = document.getElementById('mapUser');
    if (mapEl) {
        mapEl.style.height = window.innerWidth < 768 ? '280px' : '500px';
    }
    if (mapUser) {
        setTimeout(function () {
            mapUser.invalidateSize();
        }, 50);
    }
}

document.addEventListener('click', function (e) {
    var tab = e.target.closest('a[href="#menu3"]');
    if (tab) {
        setTimeout(refreshTrackingMap, 250);
    }
});

const connection = new signalR.HubConnectionBuilder().withUrl("/locationHub").withAutomaticReconnect().build();

function sendLocation() {
    if (!connection || connection.state !== signalR.HubConnectionState.Connected) {
        return;
    }
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            connection.invoke("SendLocation", position.coords.latitude, position.coords.longitude)
                .catch(err => console.error(err));
        });
    }
}

connection.start().then(() => {
    console.log('Google Map Connection started');
    sendLocation();
    setInterval(sendLocation, 4000);
}).catch(err => console.error(err));

connection.on("ReceiveLocation", (userId, vehicalNumber, latitude, longitude) => {
    if (window.location.href.indexOf('RequestTracking') !== -1) {
        var driverEl = document.getElementById('driverIdForTracking');
        if (!driverEl) {
            return;
        }
        var driver = parseInt(driverEl.textContent, 10);
        if (driver == userId) {
            updateMapUser(userId, vehicalNumber, latitude, longitude);
        }
    } else {
        updateMap(userId, vehicalNumber, latitude, longitude);
    }
});

function bootMaps() {
    initUserMap();
    initMap();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootMaps);
} else {
    bootMaps();
}