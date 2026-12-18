package com.f1draft.historical;
import jakarta.persistence.*;
@Entity @Table(name="engine_supplier_version")
public class EngineSupplierVersion {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false,length=120) private String name;
 @Column(nullable=false) private Integer season;
 @Column(nullable=false) private Integer rating;
 @Column(length=120) private String constructorName;
 protected EngineSupplierVersion(){}
 public EngineSupplierVersion(String name,Integer season,Integer rating,String constructorName){this.name=name;this.season=season;this.rating=rating;this.constructorName=constructorName;}
 public Long getId(){return id;} public String getName(){return name;} public Integer getSeason(){return season;} public Integer getRating(){return rating;} public String getConstructorName(){return constructorName;}
}
