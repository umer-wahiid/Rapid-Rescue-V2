let map;
let markers = {};

let mapUser, directionsService, directionsRenderer;
let markersUser = {};

function initMap() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;

            // Initialize the map centered on the user's current location
            map = new google.maps.Map(document.getElementById('map'), {
                center: { lat: userLat, lng: userLng },
                zoom: 11 // Adjust zoom level to your preference
            });

            // Optionally, add a custom marker for the user's initial location
            const userId = "55";
            markers[userId] = new google.maps.Marker({
                position: { lat: userLat, lng: userLng },
                map: map,
                title: "Your Location",
                icon: {
                    //url: 'https://maps.google.com/mapfiles/kml/shapes/target.png', // Use custom URL or point symbol
                    url: 'https://maps.google.com/mapfiles/kml/shapes/man.png', // Use custom URL or point symbol
                    scaledSize: new google.maps.Size(40, 40) // Adjust size to your preference
                }
            });
        }, () => {
            // If location access is denied or unavailable, fallback to default center
            map = new google.maps.Map(document.getElementById('map'), {
                center: { lat: 0, lng: 0 }, // Fallback center (you can change this)
                zoom: 2
            });
            alert("Unable to retrieve your location.");
        });
    } else {
        // If the browser doesn't support Geolocation, set a default center
        map = new google.maps.Map(document.getElementById('map'), {
            center: { lat: 0, lng: 0 }, // Fallback center (you can change this)
            zoom: 2
        });
        alert("Geolocation is not supported by this browser.");
    }
}

// Function to update the map with new user location
function updateMap(userId, vehicalNumber, latitude, longitude) {
    if (markers[userId]) {
        // Update marker position
        markers[userId].setPosition({ lat: latitude, lng: longitude });
    } else {
        // Create a new marker for other users
        markers[userId] = new google.maps.Marker({
            position: { lat: latitude, lng: longitude },
            map: map,
            title: vehicalNumber.toString(),
            icon: {
                url: 'https://img.icons8.com/ios-filled/50/000000/ambulance.png', // Different icon for other users (optional)
                scaledSize: new google.maps.Size(30, 30) // Adjust size for other users
            }
        });
    }
}

function createUserMap(center) {
    var el = document.getElementById('mapUser');
    if (!el || !window.google || !google.maps) {
        return;
    }
    mapUser = new google.maps.Map(el, {
        center: center,
        zoom: 13
    });
    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer();
    directionsRenderer.setMap(mapUser);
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
            markersUser["user"] = new google.maps.Marker({
                position: { lat: userLat, lng: userLng },
                map: mapUser,
                title: "Your Location",
                icon: {
                    url: 'https://maps.google.com/mapfiles/kml/shapes/man.png',
                    scaledSize: new google.maps.Size(40, 40)
                }
            });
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
        markersUser[userId].setPosition({ lat: latitude, lng: longitude });
    } else {
        markersUser[userId] = new google.maps.Marker({
            position: { lat: latitude, lng: longitude },
            map: mapUser,
            title: (vehicalNumber || "Ambulance").toString(),
            icon: {
                url: 'https://img.icons8.com/ios-filled/50/000000/ambulance.png',
                scaledSize: new google.maps.Size(30, 30)
            }
        });
    }

    const destination = { lat: latitude, lng: longitude };
    mapUser.setCenter(destination);

    function applyEta(origin) {
        var estimated = estimateEta(origin, destination);
        setEtaText(estimated.distanceText, estimated.timeText);

        if (window.google && google.maps && google.maps.DistanceMatrixService) {
            const service = new google.maps.DistanceMatrixService();
            service.getDistanceMatrix(
                {
                    origins: [origin],
                    destinations: [destination],
                    travelMode: 'DRIVING',
                },
                function (response, status) {
                    if (status === 'OK' && response.rows[0].elements[0].status === 'OK') {
                        const result = response.rows[0].elements[0];
                        setEtaText(result.distance.text, result.duration.text);
                        displayRoute(origin, destination);
                    }
                }
            );
        }
    }

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (position) {
            applyEta({
                lat: position.coords.latitude,
                lng: position.coords.longitude
            });
        }, function () {
            applyEta(mapUser.getCenter() ? { lat: mapUser.getCenter().lat(), lng: mapUser.getCenter().lng() } : destination);
        });
    } else {
        applyEta(destination);
    }
}

function displayRoute(origin, destination) {
    if (!directionsService || !directionsRenderer) {
        return;
    }
    directionsService.route(
        {
            origin: origin,
            destination: destination,
            travelMode: google.maps.TravelMode.DRIVING,
        },
        function (response, status) {
            if (status === 'OK') {
                directionsRenderer.setDirections(response);
            }
        }
    );
}

function refreshTrackingMap() {
    if (mapUser && window.google && google.maps) {
        google.maps.event.trigger(mapUser, 'resize');
        var center = mapUser.getCenter();
        if (center) {
            mapUser.setCenter(center);
        }
        var mapEl = document.getElementById('mapUser');
        if (mapEl) {
            mapEl.style.height = mapEl.offsetWidth > 0 ? (window.innerWidth < 768 ? '280px' : '500px') : mapEl.style.height;
        }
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