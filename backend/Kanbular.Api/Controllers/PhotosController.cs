using Kanbular.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kanbular.Api.Controllers;

// Fotos de perfil, pro <img src> dos avatares.
[Authorize]
[ApiController]
public class PhotosController : ControllerBase
{
    private readonly AuthService _auth;

    public PhotosController(AuthService auth)
    {
        _auth = auth;
    }

    // GET /api/photos/{id}: o id é sorteado e só chega pra quem já vê a pessoa
    // em alguma lista. Foto nova = id novo, então esta aqui nunca muda.
    [HttpGet("api/photos/{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var (data, contentType) = await _auth.GetPhotoAsync(id);
        Response.Headers.CacheControl = "private, max-age=31536000, immutable";
        return File(data, contentType);
    }
}
