package com.f1draft.historical;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/api/historical")
public class HistoricalAssetController {
    private final DriverVersionRepository drivers;
    private final DriverIdentityRepository identities;
    private final ConstructorSeasonRepository constructors;
    private final TeamPrincipalVersionRepository principals;
    private final EngineSupplierVersionRepository engines;
    public HistoricalAssetController(DriverVersionRepository drivers, DriverIdentityRepository identities, ConstructorSeasonRepository constructors, TeamPrincipalVersionRepository principals, EngineSupplierVersionRepository engines) { this.drivers=drivers; this.identities=identities; this.constructors=constructors; this.principals=principals; this.engines=engines; }

    public record DriverRequest(@NotBlank String name, @NotNull @Min(1950) @Max(2100) Integer season, @NotNull @Min(1) @Max(100) Integer rating, @NotBlank String constructorName, String label) {}
    public record ConstructorRequest(@NotBlank String name, @NotNull @Min(1950) @Max(2100) Integer season, @NotNull @Min(1) @Max(100) Integer rating, @NotNull @Min(1) @Max(100) Integer reliability, String color, String engineSupplier, String teamPrincipal) {}
    public record PrincipalRequest(@NotBlank String name, @NotNull Integer season, @NotNull @Min(1) @Max(100) Integer rating, String constructorName) {}
    public record EngineRequest(@NotBlank String name, @NotNull Integer season, @NotNull @Min(1) @Max(100) Integer rating, String constructorName) {}

    @GetMapping("/drivers") public List<DriverVersion> getDrivers(){return drivers.findAllByOrderBySeasonDescIdAsc();}
    @PostMapping("/drivers") @ResponseStatus(HttpStatus.CREATED) public DriverVersion createDriver(@Valid @RequestBody DriverRequest r){DriverIdentity identity=identities.findByNameIgnoreCase(r.name().trim()).orElseGet(()->identities.save(new DriverIdentity(r.name())));return drivers.save(new DriverVersion(identity,r.season(),r.rating(),r.constructorName(),r.label()));}
    @PutMapping("/drivers/{id}") public DriverVersion updateDriver(@PathVariable Long id,@Valid @RequestBody DriverRequest r){DriverVersion v=drivers.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));DriverIdentity identity=identities.findByNameIgnoreCase(r.name().trim()).orElseGet(()->identities.save(new DriverIdentity(r.name())));v.update(identity,r.season(),r.rating(),r.constructorName(),r.label());return drivers.save(v);}
    @DeleteMapping("/drivers/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteDriver(@PathVariable Long id){drivers.deleteById(id);}

    @GetMapping("/constructors") public List<ConstructorSeason> getConstructors(){return constructors.findAllByOrderBySeasonDescNameAsc();}
    @PostMapping("/constructors") @ResponseStatus(HttpStatus.CREATED) public ConstructorSeason createConstructor(@Valid @RequestBody ConstructorRequest r){return constructors.save(new ConstructorSeason(r.name(),r.season(),r.rating(),r.reliability(),r.color(),r.engineSupplier(),r.teamPrincipal()));}
    @PutMapping("/constructors/{id}") public ConstructorSeason updateConstructor(@PathVariable Long id,@Valid @RequestBody ConstructorRequest r){ConstructorSeason v=constructors.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));v.update(r.name(),r.season(),r.rating(),r.reliability(),r.color(),r.engineSupplier(),r.teamPrincipal());return constructors.save(v);}
    @DeleteMapping("/constructors/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteConstructor(@PathVariable Long id){constructors.deleteById(id);}

    @GetMapping("/principals") public List<TeamPrincipalVersion> getPrincipals(){return principals.findAll();}
    @PostMapping("/principals") @ResponseStatus(HttpStatus.CREATED) public TeamPrincipalVersion createPrincipal(@Valid @RequestBody PrincipalRequest r){return principals.save(new TeamPrincipalVersion(r.name(),r.season(),r.rating(),r.constructorName()));}
    @DeleteMapping("/principals/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deletePrincipal(@PathVariable Long id){principals.deleteById(id);}
    @GetMapping("/engines") public List<EngineSupplierVersion> getEngines(){return engines.findAll();}
    @PostMapping("/engines") @ResponseStatus(HttpStatus.CREATED) public EngineSupplierVersion createEngine(@Valid @RequestBody EngineRequest r){return engines.save(new EngineSupplierVersion(r.name(),r.season(),r.rating(),r.constructorName()));}
    @DeleteMapping("/engines/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteEngine(@PathVariable Long id){engines.deleteById(id);}
}
