// TESTING SCRIPT...DO NOT MODIFY IN ANY WAY!

import fs from 'fs';
import { fileURLToPath } from 'url';
import { resolve, dirname, join } from 'path';
import request from 'supertest';
import { beforeAll, afterAll, describe, it, expect } from '@jest/globals';

const PORT = 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Define the path to the app.js or server.js file
//const appPath = resolve(__dirname, '../../app.js');
const appFile = resolve(__dirname, '../../app.js');
const serverFile = resolve(__dirname, '../../server.js');

let appPath;
if (fs.existsSync(appFile)) {
    appPath = appFile;
} else if (fs.existsSync(serverFile)) {
    appPath = serverFile;
} else {
    throw new Error('Neither app.js nor server.js was found.');
}

// Backup original app.js content to restore later
let originalAppContent = '';

// Function to modify the app.js content
async function modifyApp() {
  // Read the original content of app.js
  originalAppContent = fs.readFileSync(appPath, 'utf8');

  // 1. Find the line containing `express()` and prepend `export` if it starts with `const` or `let`, and doesn't already start with `export`
  const modifiedAppContent = originalAppContent.replace(
    /^(?!export\s+)(const|let\s+.*express\(\);)/gm, // Matches lines starting with `const` or `let` and containing `express()`, but not already exported
    'export $1' // Prepend `export` to the matched line
  );

  // 2. Comment out the entire block where `app.listen` is called
  const finalModifiedAppContent = modifiedAppContent.replace(
    /app\.listen\(([^()]*(?:\((?:[^()]|\([^()]*\))*\)[^()]*)*)\)/gm, // Match app.listen, including the curly brace and all lines inside it
    (match) => {
      // Comment out the entire block
      return `/* ${match} */`;
    }
  );

  // Write the modified content back to app.js (overwriting the original temporarily)
  fs.writeFileSync(appPath, finalModifiedAppContent, 'utf8');

  // find the reference to chinook db file and update with test db that accompanies test script
  replaceChinookDbString(process.cwd());

  // Now, import app dynamically after modifications
  const { app } = await import(appPath);

  global.app = app.listen(PORT, () => {
    console.log(`Test server running on port ${PORT}`)
  });
}

function replaceChinookDbString(dir) {
    const excludeDirs = ['.github', '.vscode', 'node_modules'];
    const files = fs.readdirSync(dir);

    files.forEach(file => {
        const fullPath = join(dir, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            if (!excludeDirs.includes(file)) {
                replaceChinookDbString(fullPath); // Recurse into subdirectory
            }
        } else if (file.endsWith('.js')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            if (content.includes('./database/chinook.sqlite')) {
                console.log(`Found reference to chinook.sqlite file in: ${fullPath}`)
                const newContent = content.replace('./database/chinook.sqlite', './.github/workflows/chinook-test.sqlite');
                fs.writeFileSync(fullPath, newContent, 'utf8');
                console.log(`Updated: ${fullPath} with path to test database`);
            }
        }
    });
}

beforeAll(async () => {
    // Modify app.js before the tests
    await modifyApp();
});


afterAll((done) => {
    // Close the server after tests are done
    if (global.app) {
      global.app.close(() => {
        console.log('Test server shut down');
        done(); // Ensure Jest knows the test is complete
      });
    } else {
      done(); // In case the server wasn't started, still call done to avoid hanging
    }
});

//GET ALBUM TRACKS
describe('GET /api/albums/:id/tracks - Retrieve all tracks for an album', () => {
    const endpoint = '/api/albums/..albumId../tracks';
    const albumWithTracksId = 207;
    const albumWithoutTracksId = 348;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const testEndpoint = endpoint.replace('..albumId..', albumWithTracksId);
        const response = await request(app).get(testEndpoint);
        if (response.status === 404) {
            throw new Error('Endpoint not yet implemented');
        }
    });

    it('should return the correct status code for existing album with tracks', async () => {
        const testEndpoint = endpoint.replace('..albumId..', albumWithTracksId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });

    it('should return the correct status code for existing album with no tracks', async () => {
        const testEndpoint = endpoint.replace('..albumId..', albumWithoutTracksId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });
    
    it('should return an array of tracks from the database for existing album with tracks', async () => {
        const testEndpoint = endpoint.replace('..albumId..', albumWithTracksId);

        let response = await request(app).get(testEndpoint);

        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);

        response.body.forEach((track) => {
            expect(typeof track).toBe('object');
            expect(track.TrackId).not.toBeUndefined();
            expect(track.Name).not.toBeUndefined();
            expect(track.Milliseconds).not.toBeUndefined();
        });
    });

    it('should return an empty array from the database for existing album without tracks', async () => {
        const testEndpoint = endpoint.replace('..albumId..', albumWithoutTracksId);
        let response = await request(app).get(testEndpoint);
       
        expect(Array.isArray(response.body)).toBe(true); 
        expect(response.body.length).toBe(0);
    });

    it('should return appropriate response code when album id does not exist in db', async () => {
        const nonExistentAlbumId = 9999;
        const testEndpoint = endpoint.replace('..albumId..', nonExistentAlbumId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(404);
    });
});


//GET SINGLE TRACK BY ID
describe('GET /api/tracks/:id - Retrieve a track by id', () => {
    const endpoint = '/api/tracks/..id..';
    const trackId = 100;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const testEndpoint = endpoint.replace('..id..', trackId);
        const response = await request(app).get(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });
      
    it('should return a track with needed data fields when a valid ID is provided', async () => {
        const testEndpoint = endpoint.replace('..id..', trackId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
        expect(typeof response.body).toBe('object');
        expect(response.body.TrackId).not.toBeUndefined()
        expect(response.body.Name).not.toBeUndefined()
        expect(response.body.Milliseconds).not.toBeUndefined()
        expect(response.body.MediaTypeId).not.toBeUndefined()
    });

    it('should return appropriate response code when a track is not found', async () => {
        const nonExistentTrackId = 9999;
        const testEndpoint = endpoint.replace('..id..', nonExistentTrackId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(404);
    });
});

//DELETE SINGLE TRACK BY ID
describe('DELETE /api/tracks/:id - Delete a track by id', () => {
    const endpoint = '/api/tracks/..id..';

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 2345;
        const testEndpoint = endpoint.replace('..id..', idToTest);
        const response = await request(app).get(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });

    it('should delete an existing track by id and return the appropriate status', async () => {
        const trackIdToDelete = 345; // Monteverdi: L'Orfeo
        const testEndpoint = endpoint.replace('..id..', trackIdToDelete);
        let response = await request(app).delete(testEndpoint);
        // Assert that the status code is within the 200 range
        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to delete a track that doesn\'t exist', async () => {
        const nonExistentTrackId = 9999;
        const testEndpoint = endpoint.replace('..id..', nonExistentTrackId);
        let response = await request(app).delete(testEndpoint);
        expect(response.status).toBe(404);
    });
});

//CREATE TRACK
describe('POST /api/tracks - Create a new track', () => {
    it('with valid payload, it should create a new track and return success code with newly generated track id', async () => {
        const testEndpoint = '/api/tracks';
      
        const newTrack = {
            Name: 'New Track Entry',
            AlbumId: 77,
            MediaTypeId: 1,
            Milliseconds: 60000
        };
      
        let response = await request(app)
                              .post(testEndpoint)
                              .send(newTrack);

        expect(response.status).toBe(201);
        expect(response.body.lastInsertRowid).not.toBeUndefined();
    });
});

//UPDATE TRACK
describe('PATCH /api/tracks/:id - Update a track', () => {
    const trackIdToUpdate = 112; // Long Tall Sally
    const endpoint = `/api/tracks/..id..`;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 1787;
        const testEndpoint = endpoint.replace('..id..', idToTest);

        const fullTrackDataPayload = {
            Name: 'UPDATED',
            Milliseconds: 12345,
            MediaTypeId: 1,
            AlbumId: 12
        };

        const response = await request(app).patch(testEndpoint).send(fullTrackDataPayload);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });


    it('should update track with full payload and return success code', async () => {
        const testEndpoint = endpoint.replace('..id..', trackIdToUpdate);
        
        const fullTrackDataPayload = {
            Name: 'Long Tall Sally UPDATED',
            Milliseconds: 12345,
            MediaTypeId: 1,
            AlbumId: 12
        };
      
        let response = await request(app)
            .patch(testEndpoint)
            .send(fullTrackDataPayload);

        expect(response.status).toBe(204);
    });

    it('should update a track with partial payload (payload doesn\'t contain all required fields) and return success code', async () => {
        const testEndpoint = endpoint.replace('..id..', trackIdToUpdate);
        
        const partialTrackDataPayload = { //doesn't contain all req fields
            Name: 'Long Tall Sally UPDATED UPDATED',
            Milliseconds: 12346
        };
      
        let response = await request(app)
            .patch(testEndpoint)
            .send(partialTrackDataPayload);

        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to update a track that doesn\'t exist', async () => {
        const nonExistentTrackId = 9999;
        const testEndpoint = endpoint.replace('..id..', nonExistentTrackId);

        const fullTrackDataPayload = {
            Name: 'Updated Track',
            Milliseconds: 12345,
            MediaTypeId: 1,
            AlbumId: 12
        };

        let response = await request(app)
            .patch(testEndpoint)
            .send(fullTrackDataPayload);

        expect(response.status).toBe(404);
    });

});

//GET ARTIST ALBUMS
describe('GET /api/artists/:id/albums - Retrieve all albums for an artist', () => {
    const artistWithAlbumsId = 90 ; //Iron Maiden
    const artistWithoutAlbumsId = 192; //DJ Dolores & Orchestra Santa Massa
    
    const endpoint = `/api/artists/..artistId../albums`;
    
    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const testEndpoint = endpoint.replace('..artistId..', artistWithAlbumsId);
        const response = await request(app).get(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });

    it('should return the correct status code for existing artist with albums', async () => {
        const testEndpoint = endpoint.replace('..artistId..', artistWithAlbumsId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });

    it('should return the correct status code for existing artist with no albums', async () => {
        const testEndpoint = endpoint.replace('..artistId..', artistWithoutAlbumsId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });
    
    it('should return an array of albums from the database for existing artist with albums', async () => {
        const testEndpoint = endpoint.replace('..artistId..', artistWithAlbumsId);
        let response = await request(app).get(testEndpoint);
       
        expect(Array.isArray(response.body)).toBe(true); 

        // Check that the array contains objects with specific properties
        response.body.forEach((album) => {
            expect(typeof album).toBe('object');
            expect(album.AlbumId).not.toBeUndefined()
            expect(album.Title).not.toBeUndefined()
            expect(album.AlbumArt).not.toBeUndefined()
            expect(album.ReleaseYear).not.toBeUndefined()
        });
    });

    it('should return an empty array from the database for existing artist without albums', async () => {
        const testEndpoint = endpoint.replace('..artistId..', artistWithoutAlbumsId);
        let response = await request(app).get(testEndpoint);
       
        expect(Array.isArray(response.body)).toBe(true); 
        expect(response.body.length).toBe(0);
    });

    it('should return appropriate response code when a specified artist id does not exist', async () => {
        const nonExistentArtistId = 9999; // Assuming this ID does not exist in the database
        const testEndpoint = endpoint.replace('..artistId..', nonExistentArtistId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(404);
    });
})

//GET SINGLE ALBUM BY ID
describe('GET /api/albums/:id - Retrieve an album by id', () => {
    const albumId = 244; // Van Halen
    const endpoint = `/api/albums/..albumId..`;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const testEndpoint = endpoint.replace('..albumId..', albumId);
        const response = await request(app).get(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });

    it('should return an album with needed data fields when a valid ID is provided', async () => {
        const testEndpoint = endpoint.replace('..albumId..', albumId);
        let response = await request(app).get(testEndpoint);
      
        expect(response.status).toBe(200);
        expect(typeof response.body).toBe('object');
        expect(response.body.AlbumId).not.toBeUndefined()
        expect(response.body.Title).not.toBeUndefined()
        expect(response.body.ReleaseYear).not.toBeUndefined()
    });

    it('should return appropriate response code when a specified album record does not exist', async () => {
        const albumId = 9999; // Assuming this ID does not exist in the database
        const testEndpoint = endpoint.replace('..albumId..', albumId);
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(404);
    });
});

//DELETE SINGLE ALBUM BY ID
describe('DELETE /api/albums/:id - Delete an album by id', () => {
    const endpoint = '/api/albums/..albumId..';

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 346;
        const testEndpoint = endpoint.replace('..albumId..', idToTest);
        const response = await request(app).delete(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });
  
    it('should delete an album with existing id and return appropriate status', async () => {
        const albumIdToDelete = 221; // The very best of The Who
        const testEndpoint = endpoint.replace('..albumId..', albumIdToDelete);

        let response = await request(app).delete(testEndpoint);

        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to delete an album that doesn\'t exist', async () => {
        const nonExistentAlbumId = 9999;
        const testEndpoint = endpoint.replace('..albumId..', nonExistentAlbumId);
        let response = await request(app).delete(testEndpoint);
        expect(response.status).toBe(404);
    });      
});

//CREATE ALBUM
describe('POST /api/albums - Create a new album', () => {
    it('with valid payload it should create a new album and return appropriate success code and newly generated album id', async () => {
        const testEndpoint = '/api/albums';
      
        const newAlbum = {
            Title: 'Test Album',
            ArtistId: 105
        };
      
        let response = await request(app)
            .post(testEndpoint)
            .send(newAlbum);

        expect(response.status).toBe(201);
        expect(response.body.lastInsertRowid).not.toBeUndefined();
    });
});

//UPDATE ALBUM
describe('PATCH /api/albums/:id - Update an album', () => {
    const endpoint = '/api/albums/..albumId..';

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 338;
        const testEndpoint = endpoint.replace('..albumId..', idToTest);

        const fullAlbumDataPayload = {
            Title: 'Updated Album',
            ReleaseYear: 1966,
            ArtistId: 90
        };

        const response = await request(app).patch(testEndpoint).send(fullAlbumDataPayload);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });

    it('should update album with full payload and return expected success code', async () => {
        const albumIdToUpdate = 112; // The Number of the Beast
        const testEndpoint = endpoint.replace('..albumId..', albumIdToUpdate);
        const fullAlbumDataPayload = {
            Title: 'The number',
            ReleaseYear: 1966,
            ArtistId: 90
        };
      
        let response = await request(app)
              .patch(testEndpoint)
              .send(fullAlbumDataPayload);

        expect(response.status).toBe(204);
    });

    it('should update album with partial payload (payload doesn\'t contain all required fields) and return expected success code', async () => {
        const albumIdToUpdate = 112; // The Number of the Beast
        const testEndpoint = endpoint.replace('..albumId..', albumIdToUpdate);
        const partialAlbumDataPayload = { //doesn't contain all req fields
            Title: 'The Number of the Beast UPDATED UPDATED'
        };
      
        let response = await request(app)
            .patch(testEndpoint)
            .send(partialAlbumDataPayload);

        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to update an album that doesn\'t exist', async () => {
        const nonExistentAlbumId = 9999;
        const testEndpoint = endpoint.replace('..albumId..', nonExistentAlbumId);
        const fullAlbumDataPayload = {
            Title: 'UPDATED',
            ReleaseYear: 1966,
            ArtistId: 90
        };          

        let response = await request(app)
            .patch(testEndpoint)
            .send(fullAlbumDataPayload);

        expect(response.status).toBe(404);
    });
});

//GET ARTISTS
describe('GET /api/artists - Retrieve all artists', () => {
    const testEndpoint = `/api/artists`;
  
    it('should return the correct status code', async () => {
        let response = await request(app).get(testEndpoint);
      
        expect(response.status).toBe(200);
    });

    it('should return an array of artists from the database', async () => {
        let response = await request(app).get(testEndpoint);
        expect(Array.isArray(response.body)).toBe(true);
        response.body.forEach(artist => {
            expect(typeof artist).toBe('object');
            expect(artist.ArtistId).not.toBeUndefined()
            expect(artist.Name).not.toBeUndefined()
        });
    });
})

//SEARCH ARTISTS
describe('GET /api/artists/search/:searchTerm - Search Artists', () => {
    const searchTerm = 'ing'
    const searchRegex = new RegExp(searchTerm, 'i')
    const testEndpoint = `/api/artists/search/${searchTerm}`;

    it('should return the correct status code', async () => {
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });

    it('should return an array of artists from the database that match the search term', async () => {
        let response = await request(app).get(testEndpoint);
      
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body.length).toBeGreaterThan(0);
    
        response.body.forEach(artist => {
            expect(typeof artist).toBe('object');
            expect(artist.ArtistId).not.toBeUndefined()
            expect(artist.Name).toMatch(searchRegex)
        });
    });
})

//GET SINGLE ARTIST BY ID
describe('GET /api/artists/:id - Retrieve an artist by id', () => {
    const artistId = 128; // Rush
    const endpoint = '/api/artists/..artistId..';

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const testEndpoint = endpoint.replace('..artistId..', artistId);
        const response = await request(app).get(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });
  
    it('should return an artist with needed data fields when a valid ID is provided', async () => {
        const testEndpoint = endpoint.replace('..artistId..', artistId);
        let response = await request(app).get(testEndpoint);
        
        expect(response.status).toBe(200);
        expect(typeof response.body).toBe('object');
        expect(response.body.ArtistId).not.toBeUndefined()
        expect(response.body.Name).not.toBeUndefined()
    });

    it('should return appropriate response code when an artist is not found', async () => {
        const artistId = 9999; // Assuming this ID does not exist in the database
        let response = await request(app).get(`/api/artists/${artistId}`);
        expect(response.status).toBe(404);
    });      
});

//DELETE SINGLE ARTIST BY ID
describe('DELETE /api/artists/:id - Delete an artist by id', () => {
    const endpoint = `/api/artists/..artistId..`;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 275;
        const testEndpoint = endpoint.replace('..artistId..', idToTest);
        const response = await request(app).delete(testEndpoint);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });
    
    it('should delete an artist with existing id and return appropriate status', async () => {
        const artistIdToDelete = 118; // Pearl Jam
        const testEndpoint = endpoint.replace('..artistId..', artistIdToDelete);
        let response = await request(app).delete(testEndpoint);
      
        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to delete an artist that doesn\'t exist', async () => {
        const nonExistentArtistId = 9999;
        const testEndpoint = endpoint.replace('..artistId..', nonExistentArtistId);
        let response = await request(app).delete(testEndpoint);
        expect(response.status).toBe(404);
    });
});

//CREATE ARTIST
describe('POST /api/artists - Create a new artist', () => {
    it('a valid payload should create a new artist and return appropriate success code along with newly generated id', async () => {
        const testEndpoint = '/api/artists';
        const newArtist = {
            Name: 'Test Artist'
        };
        
        let response = await request(app).post(testEndpoint).send(newArtist);

        expect(response.status).toBe(201);
        expect(response.body.lastInsertRowid).not.toBeUndefined();
    });
});

//UPDATE ARTIST
describe('PATCH /api/artists/:id - Update an artist', () => {
    const endpoint = `/api/artists/..artistId..`;

    beforeAll(async () => {
        // determine if the test endpoint exists yet...
        const idToTest = 231;
        const testEndpoint = endpoint.replace('..artistId..', idToTest);
        const updatePayload = {
            Name: 'Ton Koopman UPDATED'
        }
        const response = await request(app).patch(testEndpoint).send(updatePayload);
        if(response.status === 404){
            throw new Error('Endpoint not yet implemented');
        }
    });
  
    it('valid payload should update an artist and return expected status code', async () => {
        const artistIdToUpdate = 112; // Olodum
        const testEndpoint = endpoint.replace('..artistId..', artistIdToUpdate);
        const updatePayload = {
            Name: 'Olodum UPDATED'
        };

        let response = await request(app).patch(testEndpoint).send(updatePayload);

        expect(response.status).toBe(204);
    });

    it('should return appropriate response code when attempting to update an artist that doesn\'t exist', async () => {
        const nonExistentArtistId = 9999;
        const testEndpoint = endpoint.replace('..artistId..', nonExistentArtistId);
        const updatePayload = {
            Name: 'UPDATED'
        };

        let response = await request(app)
            .patch(testEndpoint)
            .send(updatePayload);

        expect(response.status).toBe(404);
    });      
});

//GET MEDIATYPES
describe('GET /api/mediatypes - Retrieve all mediatypes', () => {
    const testEndpoint = `/api/mediatypes`;

    it('should return the correct success status code', async () => {
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });

    it('should return an array of mediatypes from the database', async () => {
        let response = await request(app).get(testEndpoint);
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body.length).toBeGreaterThan(0);
        response.body.forEach(mediaType => {
            expect(typeof mediaType).toBe('object');
            expect(mediaType.MediaTypeId).not.toBeUndefined()
            expect(mediaType.Name).not.toBeUndefined()
        });
    });
})

//GET THEMES
describe('GET /api/themes - Retrieve all themes', () => {
    const testEndpoint = `/api/themes`;
   
    it('should return the correct success status code', async () => {
        let response = await request(app).get(testEndpoint);
        expect(response.status).toBe(200);
    });

    it('should return an array of themes from the database', async () => {
        let response = await request(app).get(testEndpoint);
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body.length).toBeGreaterThan(0);
        response.body.forEach(theme => {
            expect(typeof theme).toBe('object');
            expect(theme.id).not.toBeUndefined()
            expect(theme.integrity).not.toBeUndefined()
            expect(theme.href).not.toBeUndefined()
            expect(theme.theme).not.toBeUndefined()
        });
    });
})

//VALIDATION
describe('VALIDATION TESTS', () => {
  
    it('CREATE ARTIST - missing name', async () => {
        const testEndpoint = '/api/artists';
        const invalidArtistWithMissingName = { Name: '' };
    
        let response = await request(app).post(testEndpoint).send(invalidArtistWithMissingName);

        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
        expect(typeof message).toBe('string');
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.length).toBeGreaterThan(0);
        });
    });

    it('CREATE ARTIST - name too long', async () => {
        const testEndpoint = '/api/artists';
        const invalidArtistWithNameTooLong = {
            Name: 'This name is too long fhkajsdhfkajsdhfkajsdhfkajsdhfkjasdhfkajsdhfkajsdhfkajsdhfkajsdhfkjasdhfkajsdhfkajshdsjadhfjahasdjd'
        };

        let response = await request(app).post(testEndpoint).send(invalidArtistWithNameTooLong);
    
        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
      
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE ALBUM - missing title', async () => {
        const testEndpoint = '/api/albums';
        const invalidAlbum = {
            Title: '',
            ArtistId: 102
        };

        let response = await request(app).post(testEndpoint).send(invalidAlbum);
    
        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE ALBUM - title too long', async () => {
        const testEndpoint = '/api/albums';
        const invalidAlbum = {
            Title: 'This title is definitely way too long to pass validation alskdjflaks djflak sdlkka sdlkfj alksdj flakjs dflkajs dflkja sldkfj alksdj flaksj dflkaj sdlkfj aldskjf lakdjf laksjd flaksj dlfkaj sdlkfj alskdjf laskdj', // > allowed length
            ArtistId: 102
        };
    
        let response = await request(app).post(testEndpoint).send(invalidAlbum);
    
        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE TRACK - missing name', async () => {
        const testEndpoint = '/api/tracks';
        const invalidTrackWithMissingName = {
            Name: '',
            AlbumId: 77,
            MediaTypeId: 1,
            Milliseconds: 60000
        };

        let response = await request(app).post(testEndpoint).send(invalidTrackWithMissingName);
    
        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE TRACK - missing AlbumId', async () => {
        const testEndpoint = '/api/tracks';
        const invalidTrackWithMissingAlbumId = {
            Name: 'Test Track',
            MediaTypeId: 1,
            Milliseconds: 60000
        };

        let response = await request(app).post(testEndpoint).send(invalidTrackWithMissingAlbumId);
    
        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE TRACK - missing MediaTypeId', async () => {
        const testEndpoint = '/api/tracks';
        const invalidTrackMissingMediaTypeId = {
            Name: 'Test Track',
            AlbumId: 77,
            Milliseconds: 60000
        };

        let response = await request(app).post(testEndpoint).send(invalidTrackMissingMediaTypeId);

        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE TRACK - missing Milliseconds', async () => {
        const testEndpoint = '/api/tracks';
        const invalidTrackWithMissingMilliseconds = {
            Name: 'Test Track',
            AlbumId: 77,
            MediaTypeId: 1
        };

        let response = await request(app).post(testEndpoint).send(invalidTrackWithMissingMilliseconds);

        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });

    it('CREATE TRACK - name too long (> 200)', async () => {
        const testEndpoint = '/api/tracks';
        const invalidTrackTitleTooLong = {
            Name: 'This title is too long sdjfhkasjdhfkasjdhfkajsdhfkajsdhfkajsdhfkajsdhfkajsdhfkajshdfkajsdhfkajshdfkajshdfkajshdfkjahsdfkajshdfkjashdfkajshdfkajshdfkjahsdfkjahsdfkjashdfkjahsdfkjashdfkjashdfkjahsdfkjahs',
            AlbumId: 77,
            MediaTypeId: 1,
            Milliseconds: 60000
        };

        let response = await request(app).post(testEndpoint).send(invalidTrackTitleTooLong);

        expect(response.status).toBe(422);
        expect(response.body).toHaveProperty('validation');
        expect(response.body.validation).toHaveProperty('body');
    
        const { message, keys } = response.body.validation.body;
    
        expect(Array.isArray(keys)).toBe(true);
        expect(keys.length).toBeGreaterThan(0);
    
        const messages = message.includes('. ') ? message.split('. ') : [message];
    
        expect(messages.length).toBeGreaterThan(0);
    
        messages.forEach(msg => {
            expect(typeof msg).toBe('string');
            expect(msg.trim().length).toBeGreaterThan(0);
        });
    });
})
